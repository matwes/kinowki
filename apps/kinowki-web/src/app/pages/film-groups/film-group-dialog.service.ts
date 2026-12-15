import { inject, Service } from '@angular/core';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';

import type { FilmGroupDto } from '@kinowki/shared';
import { FilmGroupApiService } from '../../core/api';
import { openCatalogDialog } from '../../shared/dialogs/catalog-dialog';
import { NameDialogComponent } from '../../shared/dialogs/name-dialog.component';

@Service({ autoProvided: false })
export class FilmGroupDialogService {
  private readonly dialogs = inject(DialogService);
  private readonly api = inject(FilmGroupApiService);

  open(item?: FilmGroupDto) {
    return openCatalogDialog(this.dialogs, NameDialogComponent, {
      header: item ? 'Edytuj grupę' : 'Dodaj grupę',
      width: '40%',
      breakpoints: { '850px': '90vw' },
      data: {
        name: item?.name,
        save: (input) =>
          item ? this.api.update(item._id, { ...input, revision: item.revision }) : this.api.create(input),
      },
    });
  }
}
