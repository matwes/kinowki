import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';

import { AuthApiService } from '../../core/api/auth-api.service';
import { injectAuthForm } from '../auth-form';
import { LogoComponent } from '../logo';

@Component({
  selector: 'app-forgot-password-dialog',
  templateUrl: './forgot-password-dialog.component.html',
  imports: [ReactiveFormsModule, IftaLabelModule, ButtonModule, InputTextModule, LogoComponent],
  host: { '(document:keydown.escape)': 'dialog.close()' },
})
export class ForgotPasswordDialogComponent {
  private readonly api = inject(AuthApiService);
  readonly dialog = injectAuthForm('Wystąpił błąd podczas resetowania hasła');
  readonly form = inject(NonNullableFormBuilder).group({ email: ['', [Validators.required, Validators.email]] });
  readonly email = this.form.controls.email;

  onSubmit() {
    if (this.form.invalid) return this.form.markAllAsTouched();
    this.dialog.save(this.api.requestResetPassword(this.email.value.trim()));
  }
}
