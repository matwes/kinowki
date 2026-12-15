import { inject, Service } from '@angular/core';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';

import type { DistributorDto } from '@kinowki/shared';
import { DistributorApiService } from '../../core/api';
import { openCatalogDialog } from '../../shared/dialogs/catalog-dialog';
import { NameDialogComponent } from '../../shared/dialogs/name-dialog.component';

@Service({ autoProvided: false })
export class DistributorDialogService {
  private readonly dialogs = inject(DialogService);
  private readonly api = inject(DistributorApiService);

  open(item?: DistributorDto) {
    return openCatalogDialog(this.dialogs, NameDialogComponent, {
      header: item ? 'Edytuj dystrybutora' : 'Dodaj dystrybutora',
      width: '40%',
      data: {
        name: item?.name,
        save: (input) =>
          item ? this.api.update(item._id, { ...input, revision: item.revision }) : this.api.create(input),
      },
    });
  }
}
