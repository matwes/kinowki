import { Component, inject, signal } from '@angular/core';
import { apply, email, form, FormField, FormRoot, maxLength, pattern, required } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';

import { AuthApiService } from '../../core/api/auth-api.service';
import { newPasswordSchema } from '../../core/auth/new-password-controls';
import { injectAuthForm } from '../auth-form';
import { fieldClasses } from '../../shared/dialogs/field-classes';
import { LogoComponent } from '../logo';
import { NewPasswordFieldsComponent } from '../new-password-fields.component';

const duplicateRegistration = 'Nazwa użytkownika lub adres e-mail są już zajęte.';

@Component({
  selector: 'app-register-dialog',
  templateUrl: './register-dialog.component.html',
  providers: [fieldClasses],
  imports: [
    ButtonModule,
    FormField,
    FormRoot,
    IftaLabelModule,
    InputTextModule,
    LogoComponent,
    NewPasswordFieldsComponent,
  ],
  host: { '(document:keydown.escape)': 'dialog.close()' },
})
export class RegisterDialogComponent {
  private readonly api = inject(AuthApiService);
  readonly dialog = injectAuthForm('Wystąpił błąd podczas rejestracji', {
    CONFLICT: duplicateRegistration,
    DUPLICATE_KEY: duplicateRegistration,
    SERVICE_UNAVAILABLE:
      'Nie udało się potwierdzić rejestracji. Jeśli nie otrzymasz wiadomości, poproś o nowy link aktywacyjny.',
  });

  readonly form = form(
    signal({ name: '', email: '', credentials: { password: '', confirmPassword: '' } }),
    (path) => {
      required(path.name);
      maxLength(path.name, 50);
      pattern(path.name, /\S/);
      required(path.email);
      email(path.email);
      apply(path.credentials, newPasswordSchema);
    },
    {
      submission: {
        action: (fields) => {
          const { email, name, credentials } = fields().value();
          return this.dialog.save(this.api.register(email.trim(), credentials.password, name.trim()));
        },
      },
    }
  );
}
