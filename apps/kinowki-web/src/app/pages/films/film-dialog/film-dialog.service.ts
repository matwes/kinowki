import { Injectable, inject } from '@angular/core';
import { MessageService } from '@openng/optimus-ui/api';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { catchError, EMPTY, forkJoin, shareReplay, switchMap } from 'rxjs';

import type { FilmWithReleasesDto } from '@kinowki/shared';
import { DistributorApiService, FilmGroupApiService } from '../../../core/api';
import { apiErrorMessage } from '../../../core/errors/api-error';
import { openCatalogDialog } from '../../../shared/dialogs/catalog-dialog';
import { FilmDialogComponent } from './film-dialog.component';

@Injectable()
export class FilmDialogService {
  private readonly dialogs = inject(DialogService);
  private readonly messages = inject(MessageService);

  // The page owns this cache. Returning from distributor or group edits creates a fresh one.
  private readonly options$ = forkJoin({
    distributors: inject(DistributorApiService).getAll(),
    groups: inject(FilmGroupApiService).getAll(),
  }).pipe(shareReplay({ bufferSize: 1, refCount: true }));

  open(item?: FilmWithReleasesDto) {
    return this.options$.pipe(
      catchError((error: unknown) => {
        this.messages.add({
          severity: 'error',
          summary: 'Nie udało się otworzyć formularza filmu',
          detail: apiErrorMessage(error, 'Nie udało się pobrać dystrybutorów i grup. Spróbuj ponownie.'),
        });
        return EMPTY;
      }),
      switchMap(({ distributors, groups }) =>
        openCatalogDialog(this.dialogs, FilmDialogComponent, {
          header: item ? 'Edytuj film' : 'Dodaj film',
          width: '90%',
          data: { item, distributors: distributors.data, groups: groups.data },
        })
      )
    );
  }
}
