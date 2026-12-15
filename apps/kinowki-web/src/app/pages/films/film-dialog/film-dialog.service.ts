import { inject, Service } from '@angular/core';
import { MessageService } from '@openng/optimus-ui/api';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { catchError, defer, EMPTY, forkJoin, shareReplay, switchMap } from 'rxjs';

import type { FilmWithReleasesDto } from '@kinowki/shared';
import { DistributorApiService, FilmGroupApiService } from '../../../core/api';
import { apiErrorMessage } from '../../../core/errors/api-error';
import { openCatalogDialog } from '../../../shared/dialogs/catalog-dialog';

@Service({ autoProvided: false })
export class FilmDialogService {
  private readonly dialogs = inject(DialogService);
  private readonly messages = inject(MessageService);

  // The page owns this cache. Returning from distributor or group edits creates a fresh one.
  private readonly options$ = forkJoin({
    distributors: inject(DistributorApiService).getAll(),
    groups: inject(FilmGroupApiService).getAll(),
  }).pipe(shareReplay({ bufferSize: 1, refCount: true }));

  open(item?: FilmWithReleasesDto) {
    return forkJoin({
      options: this.options$,
      editor: defer(() => import('./film-dialog.component')),
    }).pipe(
      catchError((error: unknown) => {
        this.messages.add({
          severity: 'error',
          summary: 'Nie udało się otworzyć formularza filmu',
          detail: apiErrorMessage(
            error,
            'Nie udało się wczytać formularza lub pobrać dystrybutorów i grup. Spróbuj ponownie.'
          ),
        });
        return EMPTY;
      }),
      switchMap(({ options: { distributors, groups }, editor: { FilmDialogComponent } }) =>
        openCatalogDialog(this.dialogs, FilmDialogComponent, {
          header: item ? 'Edytuj film' : 'Dodaj film',
          width: '90%',
          data: { item, distributors: distributors.data, groups: groups.data },
        })
      )
    );
  }
}
