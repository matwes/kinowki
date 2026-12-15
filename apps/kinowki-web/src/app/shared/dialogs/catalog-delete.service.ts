import { DestroyRef, inject, Service } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService, MessageService } from '@openng/optimus-ui/api';
import { finalize, type Observable } from 'rxjs';

import { apiErrorMessage } from '../../core/errors/api-error';

interface DeleteAction {
  header: string;
  message: string;
  success: string;
  request: Observable<unknown>;
  onDeleted: () => void;
}

@Service({ autoProvided: false })
export class CatalogDeleteService {
  private readonly confirmation = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  private deleting = false;

  confirm({ header, message, success, request, onDeleted }: DeleteAction) {
    if (this.deleting) return;
    this.confirmation.confirm({
      header,
      message,
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        if (this.deleting) return;
        this.deleting = true;
        request
          .pipe(
            takeUntilDestroyed(this.destroyRef),
            finalize(() => (this.deleting = false))
          )
          .subscribe({
            next: () => {
              onDeleted();
              this.messages.add({ severity: 'success', summary: 'Sukces', detail: success, life: 3000 });
            },
            error: (error: unknown) =>
              this.messages.add({
                severity: 'error',
                summary: 'Nie udało się usunąć',
                detail: apiErrorMessage(error, 'Spróbuj ponownie.'),
              }),
          });
      },
    });
  }
}
