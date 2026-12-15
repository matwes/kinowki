import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { PasswordModule } from '@openng/optimus-ui/password';
import { timer } from 'rxjs';

import { newPasswordControls } from '../../core/auth/new-password-controls';
import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { injectSubmission } from '../../shared/dialogs/submission';
import { passwordsMatchValidator } from '../../shared/utils/password-match-validator';

@Component({
  selector: 'app-reset-password',
  templateUrl: './reset-password.component.html',
  imports: [ReactiveFormsModule, IftaLabelModule, PasswordModule, ButtonModule],
})
export class ResetPasswordComponent {
  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
  private readonly session = inject(SessionService);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = new FormGroup(newPasswordControls(), { validators: passwordsMatchValidator() });
  readonly submission = injectSubmission((error) =>
    apiErrorMessage(error, 'Wystąpił problem podczas resetowania hasła.', {
      INVALID_REQUEST: 'Link do zmiany hasła jest błędny lub stracił ważność.',
    })
  );

  constructor() {
    if (!this.token) {
      this.submission.error.set('Brakuje tokena do resetu hasła.');
      this.form.disable();
    }
  }

  onSubmit() {
    if (!this.token || this.form.disabled) return;
    if (this.form.invalid) return this.form.markAllAsTouched();
    this.submission.submit(this.session.resetPassword(this.token, this.form.controls.password.value), () => {
      this.form.disable();
      this.messages.add({ severity: 'success', summary: 'Sukces', detail: 'Hasło zostało zmienione!', life: 3000 });
      timer(3000)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.router.navigate(['/ulotki']));
    });
  }
}
