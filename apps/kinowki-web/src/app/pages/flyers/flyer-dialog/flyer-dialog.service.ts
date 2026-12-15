import { Injectable, inject } from '@angular/core';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';

import type { FlyerDto, TagDto } from '@kinowki/shared';
import { openCatalogDialog } from '../../../shared/dialogs/catalog-dialog';
import { FlyerDialogComponent } from './flyer-dialog.component';

@Injectable()
export class FlyerDialogService {
  private readonly dialogs = inject(DialogService);

  open(tags: TagDto[], item?: FlyerDto) {
    return openCatalogDialog(this.dialogs, FlyerDialogComponent, {
      data: { item, tags },
      header: item ? 'Edytuj ulotkę' : 'Dodaj ulotkę',
      width: '50vw',
      breakpoints: { '1400px': '75vw', '640px': '90vw' },
    });
  }
}
