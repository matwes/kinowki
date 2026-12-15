import { inject, Service } from '@angular/core';
import { MessageService } from '@openng/optimus-ui/api';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { catchError, defer, EMPTY, switchMap } from 'rxjs';

import type { FlyerDto, TagDto } from '@kinowki/shared';
import { openCatalogDialog } from '../../../shared/dialogs/catalog-dialog';

@Service({ autoProvided: false })
export class FlyerDialogService {
  private readonly dialogs = inject(DialogService);
  private readonly messages = inject(MessageService);

  open(tags: TagDto[], item?: FlyerDto) {
    return defer(() => import('./flyer-dialog.component')).pipe(
      catchError(() => {
        this.messages.add({
          severity: 'error',
          summary: 'Nie udało się otworzyć formularza ulotki. Spróbuj ponownie.',
        });
        return EMPTY;
      }),
      switchMap(({ FlyerDialogComponent }) =>
        openCatalogDialog(this.dialogs, FlyerDialogComponent, {
          data: { item, tags },
          header: item ? 'Edytuj ulotkę' : 'Dodaj ulotkę',
          width: '50vw',
          breakpoints: { '1400px': '75vw', '640px': '90vw' },
        })
      )
    );
  }
}
