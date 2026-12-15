import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { PasswordModule } from '@openng/optimus-ui/password';

import { AuthApiService } from '../../core/api/auth-api.service';
import { newPasswordControls } from '../../core/auth/new-password-controls';
import { passwordsMatchValidator } from '../../shared/utils/password-match-validator';
import { injectAuthForm } from '../auth-form';
import { LogoComponent } from '../logo';

const duplicateEmail = 'Użytkownik o podanym adresie e-mail już istnieje';

@Component({
  selector: 'app-register-dialog',
  templateUrl: './register-dialog.component.html',
  imports: [ReactiveFormsModule, IftaLabelModule, ButtonModule, InputTextModule, LogoComponent, PasswordModule],
  host: { '(document:keydown.escape)': 'dialog.close()' },
})
export class RegisterDialogComponent {
  private readonly api = inject(AuthApiService);
  readonly dialog = injectAuthForm('Wystąpił błąd podczas rejestracji', {
    CONFLICT: duplicateEmail,
    DUPLICATE_KEY: duplicateEmail,
  });

  readonly form = inject(NonNullableFormBuilder).group(
    {
      name: ['', [Validators.required, Validators.maxLength(50), Validators.pattern(/\S/)]],
      email: ['', [Validators.required, Validators.email]],
      ...newPasswordControls(),
    },
    { validators: passwordsMatchValidator() }
  );

  onSubmit() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    const { email, password, name } = this.form.getRawValue();
    this.dialog.save(this.api.register(email.trim(), password, name.trim()));
  }
}
