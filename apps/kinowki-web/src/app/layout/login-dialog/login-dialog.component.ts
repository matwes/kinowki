import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { PasswordModule } from '@openng/optimus-ui/password';

import { SessionService } from '../../core/auth/session.service';
import { OptimusFieldDirective } from '../../shared/directives/optimus-field.directive';
import { injectAuthForm } from '../auth-form';
import { LogoComponent } from '../logo';

@Component({
  selector: 'app-login-dialog',
  templateUrl: './login-dialog.component.html',
  imports: [
    ButtonModule,
    FormField,
    FormRoot,
    IftaLabelModule,
    InputTextModule,
    LogoComponent,
    OptimusFieldDirective,
    PasswordModule,
  ],
  host: { '(document:keydown.escape)': 'dialog.close()' },
})
export class LoginDialogComponent {
  private readonly session = inject(SessionService);
  readonly dialog = injectAuthForm('Wystąpił błąd podczas logowania', {
    UNAUTHORIZED: 'Niepoprawny e-mail lub hasło',
    FORBIDDEN: 'Konto nie zostało aktywowane. Sprawdź swoją skrzynkę mailową',
  });
  readonly form = form(signal({ email: '', password: '' }), {
    submission: {
      action: (fields) => {
        const { email, password } = fields().value();
        return this.dialog.save(this.session.login(email.trim(), password));
      },
    },
  });
}
