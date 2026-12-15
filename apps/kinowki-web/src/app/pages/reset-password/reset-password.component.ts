import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apply, disabled, form, FormRoot } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { timer } from 'rxjs';

import { newPasswordSchema } from '../../core/auth/new-password-controls';
import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { NewPasswordFieldsComponent } from '../../layout/new-password-fields.component';
import { injectSubmission } from '../../shared/dialogs/submission';

@Component({
  selector: 'app-reset-password',
  templateUrl: './reset-password.component.html',
  imports: [FormRoot, NewPasswordFieldsComponent, ButtonModule],
})
export class ResetPasswordComponent {
  private readonly session = inject(SessionService);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changed = signal(false);

  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
  readonly submission = injectSubmission((error) =>
    apiErrorMessage(error, 'Wystąpił problem podczas resetowania hasła.', {
      INVALID_REQUEST: 'Link do zmiany hasła jest błędny lub stracił ważność.',
    })
  );
  readonly form = form(
    signal({ password: '', confirmPassword: '' }),
    (path) => {
      apply(path, newPasswordSchema);
      disabled(path, { when: () => !this.token || this.changed() });
    },
    { submission: { action: (fields) => this.reset(fields.password().value()) } }
  );

  private async reset(password: string) {
    if (!this.token || this.changed()) return;
    await this.submission.submit(this.session.resetPassword(this.token, password), () => {
      this.changed.set(true);
      this.messages.add({ severity: 'success', summary: 'Sukces', detail: 'Hasło zostało zmienione!', life: 3000 });
      timer(3000)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.router.navigate(['/ulotki']));
    });
  }
}
