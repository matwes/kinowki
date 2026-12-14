import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from '@openng/optimus-ui/button';
import { DynamicDialogRef } from '@openng/optimus-ui/dynamicdialog';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { PasswordModule } from '@openng/optimus-ui/password';

import { AuthService } from '../../services';
import { LogoComponent } from '../logo';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  selector: 'app-forgot-password-dialog',
  templateUrl: './forgot-password-dialog.component.html',
  imports: [ReactiveFormsModule, IftaLabelModule, ButtonModule, InputTextModule, LogoComponent, PasswordModule],
})
export class ForgotPasswordDialogComponent {
  private readonly ref = inject(DynamicDialogRef);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);

  form = this.fb.group({ email: ['', [Validators.required, Validators.email]] });

  get email() {
    return this.form.controls.email;
  }

  error = signal<string | undefined>(undefined);
  disableButton = signal(false);

  onSubmit() {
    this.disableButton.set(true);
    this.authService.requestResetPassword(this.email.value.trim()).subscribe({
      next: () => {
        this.error.set(undefined);
        this.ref.close({ requestedResetPassword: true });
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 429) {
          this.error.set('Za dużo prób. Spróbuj ponownie później.');
        } else {
          this.error.set('Wystąpił błąd podczas resetowania hasła');
        }
        this.disableButton.set(false);
      },
    });
  }

  closeDialog() {
    this.ref.close();
  }
}
