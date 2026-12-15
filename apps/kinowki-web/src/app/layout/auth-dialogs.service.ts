import { DestroyRef, Injectable, inject, type Type } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from '@openng/optimus-ui/api';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { EMPTY, type Observable, take, takeUntil } from 'rxjs';

import { ForgotPasswordDialogComponent } from './forgot-password-dialog';
import { LoginDialogComponent } from './login-dialog';
import { RegisterDialogComponent } from './register-dialog';

@Injectable()
export class AuthDialogsService {
  private readonly dialogs = inject(DialogService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  login() {
    this.open(LoginDialogComponent).subscribe((action) => {
      if (action === 'register') {
        this.followUp(RegisterDialogComponent, 'Utworzono konto', 'Na podany e-mail wysłano link aktywacyjny');
      } else if (action === 'forgot-password') {
        this.followUp(
          ForgotPasswordDialogComponent,
          'Udało się',
          'Na podany e-mail wysłano link do zresetowania hasła'
        );
      }
    });
  }

  private followUp(component: Type<unknown>, summary: string, detail: string) {
    this.open(component).subscribe((saved) => {
      if (saved === true) this.messages.add({ severity: 'success', summary, detail, life: 3000 });
    });
  }

  private open(component: Type<unknown>): Observable<unknown> {
    const ref = this.dialogs.open(component, {
      modal: true,
      width: '25vw',
      closable: false,
      closeOnEscape: false,
      breakpoints: { '1400px': '40vw', '960px': '75vw', '640px': '90vw' },
    });
    return ref ? ref.onClose.pipe(take(1), takeUntil(ref.onDestroy), takeUntilDestroyed(this.destroyRef)) : EMPTY;
  }
}
