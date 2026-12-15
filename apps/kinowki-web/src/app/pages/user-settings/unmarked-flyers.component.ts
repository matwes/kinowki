import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CardModule } from '@openng/optimus-ui/card';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { map } from 'rxjs';

import { UnmarkedFlyersApiService } from '../../core/api';
import { apiErrorMessage } from '../../core/errors/api-error';
import { injectSubmission } from '../../shared/dialogs/submission';
import { ListErrorComponent } from '../../shared/list/list-error.component';

@Component({
  selector: 'app-unmarked-flyers',
  templateUrl: './unmarked-flyers.component.html',
  imports: [ButtonModule, CardModule, ConfirmDialogModule, ListErrorComponent],
  providers: [ConfirmationService],
})
export class UnmarkedFlyersComponent {
  private readonly api = inject(UnmarkedFlyersApiService);
  private readonly confirmation = inject(ConfirmationService);

  readonly total = rxResource({ stream: () => this.api.getTotal().pipe(map(({ data }) => data)) });
  readonly totalError = computed(() => {
    const error = this.total.error();
    return error && apiErrorMessage(error, 'Nie udało się policzyć ulotek.');
  });
  readonly bulk = injectSubmission((error) => apiErrorMessage(error, 'Nie udało się oznaczyć ulotek.'));

  confirmMarkAllAsWanted() {
    if (this.bulk.saving() || this.total.isLoading() || !this.total.hasValue()) return;
    const total = this.total.value();
    if (!total) return;

    this.confirmation.confirm({
      header: 'Oznaczyć wszystkie nieoznaczone ulotki?',
      message: `Status ${total} ulotek zostanie zmieniony na „szukam”. Tej operacji nie będzie można cofnąć.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Oznacz wszystkie',
      rejectLabel: 'Anuluj',
      acceptButtonStyleClass: 'p-button-warn',
      accept: () => this.bulk.submit(this.api.markAsWanted(), () => this.total.reload()),
    });
  }
}
