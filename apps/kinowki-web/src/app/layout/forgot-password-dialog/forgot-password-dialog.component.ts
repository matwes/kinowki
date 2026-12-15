import { Component, inject, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';

import { AuthApiService } from '../../core/api/auth-api.service';
import { injectAuthForm } from '../auth-form';
import { fieldClasses } from '../../shared/dialogs/field-classes';
import { LogoComponent } from '../logo';

@Component({
  selector: 'app-forgot-password-dialog',
  templateUrl: './forgot-password-dialog.component.html',
  providers: [fieldClasses],
  imports: [FormField, FormRoot, IftaLabelModule, ButtonModule, InputTextModule, LogoComponent],
  host: { '(document:keydown.escape)': 'dialog.close()' },
})
export class ForgotPasswordDialogComponent {
  private readonly api = inject(AuthApiService);
  readonly dialog = injectAuthForm('Wystąpił błąd podczas resetowania hasła');
  readonly form = form(
    signal({ email: '' }),
    (path) => {
      required(path.email);
      email(path.email);
    },
    {
      submission: {
        action: (fields) => this.dialog.save(this.api.requestResetPassword(fields.email().value().trim())),
      },
    }
  );
}
