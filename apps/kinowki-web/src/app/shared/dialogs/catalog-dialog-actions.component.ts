import { Component, input } from '@angular/core';
import { ButtonModule } from '@openng/optimus-ui/button';

import type { CatalogFormActions } from './catalog-dialog';

@Component({
  selector: 'app-catalog-dialog-actions',
  imports: [ButtonModule],
  template: `
    @if (dialog().error(); as error) {
      <p role="alert" class="text-red-500">{{ error }}</p>
    }
    <div class="flex flex-row-reverse gap-3">
      <p-button
        [label]="deleteLabel() || 'Zapisz'"
        [severity]="deleteLabel() ? 'danger' : 'primary'"
        type="submit"
        [loading]="dialog().saving()"
        [disabled]="dialog().saving()" />
      <p-button
        type="button"
        [disabled]="dialog().saving()"
        label="Anuluj"
        severity="secondary"
        (onClick)="dialog().cancel()" />
    </div>
  `,
})
export class CatalogDialogActionsComponent {
  readonly dialog = input.required<CatalogFormActions>();
  readonly deleteLabel = input('');
}
