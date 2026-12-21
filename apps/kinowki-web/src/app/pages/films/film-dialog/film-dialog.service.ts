import { inject, Service } from '@angular/core';
import { MessageService } from '@openng/optimus-ui/api';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { catchError, defer, EMPTY, forkJoin, map, of, switchMap } from 'rxjs';

import type { FilmEditDto } from '@kinowki/shared';
import { DistributorApiService, FilmApiService, FilmGroupApiService } from '../../../core/api';
import { apiErrorMessage } from '../../../core/errors/api-error';
import { openCatalogDialog } from '../../../shared/dialogs/catalog-dialog';

@Service({ autoProvided: false })
export class FilmDialogService {
  private readonly films = inject(FilmApiService);
  private readonly dialogs = inject(DialogService);
  private readonly messages = inject(MessageService);

  private readonly groups = inject(FilmGroupApiService).options();
  private readonly distributors = inject(DistributorApiService).options(
    (a, b) => b.releasesCount - a.releasesCount || a.name.localeCompare(b.name, 'pl')
  );

  invalidateDistributors() {
    this.distributors.invalidate();
  }

  open(film?: FilmEditDto | string) {
    return forkJoin({
      item: typeof film === 'string' ? this.films.getForEdit(film).pipe(map(({ data }) => data)) : of(film),
      distributors: this.distributors.load$,
      groups: this.groups.load$,
      editor: defer(() => import('./film-dialog.component')),
    }).pipe(
      catchError((error: unknown) => {
        this.messages.add({
          severity: 'error',
          summary: 'Nie udało się otworzyć formularza filmu',
          detail: apiErrorMessage(error, 'Nie udało się pobrać danych formularza. Spróbuj ponownie.'),
        });
        return EMPTY;
      }),
      switchMap(({ item, editor: { FilmDialogComponent } }) =>
        openCatalogDialog(this.dialogs, FilmDialogComponent, {
          header: item ? 'Edytuj film' : 'Dodaj film',
          width: '90%',
          data: { item, distributors: this.distributors.items, groups: this.groups.items },
        })
      )
    );
  }
}
