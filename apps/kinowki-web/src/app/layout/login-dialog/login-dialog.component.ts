import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { PasswordModule } from '@openng/optimus-ui/password';

import { SessionService } from '../../core/auth/session.service';
import { injectAuthForm } from '../auth-form';
import { LogoComponent } from '../logo';

@Component({
  selector: 'app-login-dialog',
  templateUrl: './login-dialog.component.html',
  imports: [ReactiveFormsModule, IftaLabelModule, ButtonModule, InputTextModule, LogoComponent, PasswordModule],
  host: { '(document:keydown.escape)': 'dialog.close()' },
})
export class LoginDialogComponent {
  private readonly session = inject(SessionService);
  readonly dialog = injectAuthForm('Wystąpił błąd podczas logowania', {
    UNAUTHORIZED: 'Niepoprawny e-mail lub hasło',
    FORBIDDEN: 'Konto nie zostało aktywowane. Sprawdź swoją skrzynkę mailową',
  });
  readonly form = inject(NonNullableFormBuilder).group({ email: '', password: '' });

  onSubmit() {
    const { email, password } = this.form.getRawValue();
    this.dialog.save(this.session.login(email.trim(), password));
  }
}
