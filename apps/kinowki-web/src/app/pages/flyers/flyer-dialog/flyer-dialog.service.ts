import { DestroyRef, inject, Service } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from '@openng/optimus-ui/api';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { catchError, defer, EMPTY, finalize, forkJoin, of, Subject, switchMap } from 'rxjs';

import type { FlyerDto, StoredFlyerDto } from '@kinowki/shared';
import { FlyerApiService, TagApiService } from '../../../core/api';
import { apiErrorMessage } from '../../../core/errors/api-error';
import { openCatalogDialog } from '../../../shared/dialogs/catalog-dialog';

@Service({ autoProvided: false })
export class FlyerDialogService {
  private readonly dialogs = inject(DialogService);
  private readonly messages = inject(MessageService);
  private readonly flyers = inject(FlyerApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly tags = inject(TagApiService).options();
  private readonly saved = new Subject<StoredFlyerDto>();
  private busy = false;

  onSaved(reload: (flyer: StoredFlyerDto) => void) {
    this.saved.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(reload);
  }

  open(source?: FlyerDto | string, duplicate = false) {
    if (this.busy) return;
    this.busy = true;
    forkJoin({
      item: typeof source === 'string' ? this.flyers.getForEdit(source) : of(source),
      tags: this.tags.load$,
      editor: defer(() => import('./flyer-dialog.component')),
    })
      .pipe(
        catchError((error: unknown) => {
          this.messages.add({
            severity: 'error',
            summary: 'Nie udało się otworzyć formularza ulotki',
            detail: apiErrorMessage(error, 'Nie udało się pobrać danych formularza. Spróbuj ponownie.'),
          });
          return EMPTY;
        }),
        switchMap(({ item, editor: { FlyerDialogComponent } }) =>
          openCatalogDialog(this.dialogs, FlyerDialogComponent, {
            data: { item, tags: this.tags.items, duplicate },
            header: duplicate ? 'Duplikuj ulotkę' : item ? 'Edytuj ulotkę' : 'Dodaj ulotkę',
            width: '50vw',
            breakpoints: { '1400px': '75vw', '640px': '90vw' },
          })
        ),
        finalize(() => (this.busy = false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ data }) => this.saved.next(data));
  }
}
