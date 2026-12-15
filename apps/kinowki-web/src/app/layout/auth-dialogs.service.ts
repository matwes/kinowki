import { DestroyRef, inject, Service, type Type } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from '@openng/optimus-ui/api';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { firstValueFrom, takeUntil } from 'rxjs';

@Service({ autoProvided: false })
export class AuthDialogsService {
  private readonly dialogs = inject(DialogService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  private active = false;

  async login() {
    if (this.active) return;
    this.active = true;
    try {
      const { LoginDialogComponent } = await import('./login-dialog');
      const action = await this.open(LoginDialogComponent);
      if (action === 'register') {
        const { RegisterDialogComponent } = await import('./register-dialog');
        if (await this.open(RegisterDialogComponent)) {
          this.success('Utworzono konto', 'Na podany e-mail wysłano link aktywacyjny');
        }
      } else if (action === 'forgot-password') {
        const { ForgotPasswordDialogComponent } = await import('./forgot-password-dialog');
        if (await this.open(ForgotPasswordDialogComponent)) {
          this.success('Udało się', 'Na podany e-mail wysłano link do zresetowania hasła');
        }
      }
    } catch {
      if (!this.destroyRef.destroyed) {
        this.messages.add({ severity: 'error', summary: 'Nie udało się otworzyć formularza. Spróbuj ponownie.' });
      }
    } finally {
      this.active = false;
    }
  }

  private success(summary: string, detail: string) {
    this.messages.add({ severity: 'success', summary, detail, life: 3000 });
  }

  private open(component: Type<unknown>): Promise<unknown> | undefined {
    if (this.destroyRef.destroyed) return;
    const ref = this.dialogs.open(component, {
      modal: true,
      width: '25vw',
      closable: false,
      closeOnEscape: false,
      breakpoints: { '1400px': '40vw', '960px': '75vw', '640px': '90vw' },
    });
    if (!ref) return;
    return firstValueFrom(ref.onClose.pipe(takeUntil(ref.onDestroy), takeUntilDestroyed(this.destroyRef)), {
      defaultValue: undefined,
    });
  }
}
