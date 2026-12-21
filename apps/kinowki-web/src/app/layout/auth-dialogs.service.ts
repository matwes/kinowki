import { DestroyRef, inject, Service, type Type } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from '@openng/optimus-ui/api';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { firstValueFrom, takeUntil } from 'rxjs';

import type { EmailLinkRequest, LoginAction } from './auth-form';

@Service({ autoProvided: false })
export class AuthDialogsService {
  private readonly dialogs = inject(DialogService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  private active = false;

  login() {
    return this.show();
  }

  register() {
    return this.show('register');
  }

  resendActivation() {
    return this.show({ type: 'resend-activation', email: '' });
  }

  private async show(request?: LoginAction) {
    if (this.active) return;
    this.active = true;
    try {
      let action: LoginAction | true | undefined = request;
      if (!action) {
        const { LoginDialogComponent } = await import('./login-dialog');
        action = await this.open(LoginDialogComponent);
      }
      if (action === 'register') {
        const { RegisterDialogComponent } = await import('./register-dialog');
        action = await this.open(RegisterDialogComponent);
        if (action === true) this.success('Utworzono konto', 'Na podany e-mail wysłano link aktywacyjny');
      }
      if (typeof action === 'object') {
        const { EmailLinkDialogComponent } = await import('./email-link-dialog');
        if (await this.open(EmailLinkDialogComponent, action)) {
          this.success(
            'Przyjęto zgłoszenie',
            action.type === 'resend-activation'
              ? 'Jeśli konto czeka na aktywację, otrzymasz e-mail z linkiem aktywacyjnym.'
              : 'Jeśli konto istnieje, otrzymasz e-mail z linkiem do zmiany hasła.'
          );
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
    this.messages.add({ severity: 'success', summary, detail, life: 5000 });
  }

  private open(component: Type<unknown>, data?: EmailLinkRequest): Promise<LoginAction | true | undefined> | undefined {
    if (this.destroyRef.destroyed) return;
    const ref = this.dialogs.open(component, {
      data,
      modal: true,
      width: '25vw',
      closable: false,
      closeOnEscape: false,
      breakpoints: { '1400px': '40vw', '960px': '75vw', '640px': '90vw' },
    });
    if (!ref) return;
    const unregister = this.destroyRef.onDestroy(() => ref.destroy());
    return firstValueFrom(ref.onClose.pipe(takeUntil(ref.onDestroy), takeUntilDestroyed(this.destroyRef)), {
      defaultValue: undefined,
    }).finally(unregister);
  }
}
