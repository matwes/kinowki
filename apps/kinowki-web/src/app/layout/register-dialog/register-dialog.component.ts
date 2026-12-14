import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from '@openng/optimus-ui/button';
import { DynamicDialogRef } from '@openng/optimus-ui/dynamicdialog';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { PasswordModule } from '@openng/optimus-ui/password';

import { AuthService } from '../../services';
import { LogoComponent } from '../logo';
import { passwordsMatchValidator } from '../../utils';

@Component({
  selector: 'app-register-dialog',
  templateUrl: './register-dialog.component.html',
  imports: [ReactiveFormsModule, IftaLabelModule, ButtonModule, InputTextModule, LogoComponent, PasswordModule],
})
export class RegisterDialogComponent {
  private readonly ref = inject(DynamicDialogRef);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);

  form = this.fb.group(
    {
      name: ['', [Validators.required, Validators.maxLength(50)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/\d/)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatchValidator() }
  );

  get name() {
    return this.form.controls.name;
  }

  get email() {
    return this.form.controls.email;
  }

  get password() {
    return this.form.controls.password;
  }

  get confirmPassword() {
    return this.form.controls.confirmPassword;
  }

  error = signal<string | undefined>(undefined);
  disableButton = signal(false);

  onSubmit() {
    this.disableButton.set(true);
    this.authService.register(this.email.value.trim(), this.password.value, this.name.value.trim()).subscribe({
      next: () => {
        this.error.set(undefined);
        this.ref.close({ registered: true });
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 429) {
          this.error.set('Za dużo prób. Spróbuj ponownie później.');
        } else if (err.status === 409) {
          this.error.set('Użytkownik o podanym adresie e-mail już istnieje');
        } else {
          this.error.set('Wystąpił błąd podczas rejestracji');
        }
        this.disableButton.set(false);
      },
    });
  }

  closeDialog() {
    this.ref.close();
  }
}
