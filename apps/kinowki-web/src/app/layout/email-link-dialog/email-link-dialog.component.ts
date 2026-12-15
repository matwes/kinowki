import { Component, inject, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { DynamicDialogConfig } from '@openng/optimus-ui/dynamicdialog';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';

import { AuthApiService } from '../../core/api/auth-api.service';
import { fieldClasses } from '../../shared/dialogs/field-classes';
import { type EmailLinkRequest, injectAuthForm } from '../auth-form';
import { LogoComponent } from '../logo';

@Component({
  selector: 'app-email-link-dialog',
  templateUrl: './email-link-dialog.component.html',
  providers: [fieldClasses],
  imports: [FormField, FormRoot, IftaLabelModule, ButtonModule, InputTextModule, LogoComponent],
  host: { '(document:keydown.escape)': 'dialog.close()' },
})
export class EmailLinkDialogComponent {
  private readonly api = inject(AuthApiService);
  private readonly request = inject<DynamicDialogConfig<EmailLinkRequest>>(DynamicDialogConfig).data;
  readonly activation = this.request?.type === 'resend-activation';
  readonly dialog = injectAuthForm('Nie udało się wysłać zgłoszenia. Spróbuj ponownie.');
  readonly form = form(
    signal({ email: this.request?.email.trim() ?? '' }),
    (path) => {
      required(path.email);
      email(path.email);
    },
    {
      submission: {
        action: (fields) => {
          const address = fields.email().value().trim();
          return this.dialog.save(
            this.activation ? this.api.resendActivation(address) : this.api.requestResetPassword(address)
          );
        },
      },
    }
  );
}
