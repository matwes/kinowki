import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from '@openng/optimus-ui/button';
import { DynamicDialogRef } from '@openng/optimus-ui/dynamicdialog';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { PasswordModule } from '@openng/optimus-ui/password';

import { AuthService } from '../../services';
import { LogoComponent } from '../logo';

@Component({
  selector: 'app-login-dialog',
  templateUrl: './login-dialog.component.html',
  imports: [ReactiveFormsModule, IftaLabelModule, ButtonModule, InputTextModule, LogoComponent, PasswordModule],
})
export class LoginDialogComponent {
  private readonly ref = inject(DynamicDialogRef);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);

  form = this.fb.group({
    email: '',
    password: '',
  });

  get email() {
    return this.form.controls.email;
  }

  get password() {
    return this.form.controls.password;
  }

  error = signal<string | undefined>(undefined);

  onSubmit() {
    this.authService.login(this.email.value, this.password.value).subscribe({
      next: () => {
        this.error.set(undefined);
        this.ref.close({ loggedIn: true });
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 429) {
          this.error.set('Za dużo prób. Spróbuj ponownie później.');
        } else if (err.status === 401) {
          this.error.set('Niepoprawny e-mail lub hasło');
        } else if (err.status === 403) {
          this.error.set('Konto nie zostało aktywowane. Sprawdź swoją skrzynkę mailową');
        } else {
          this.error.set('Wystąpił błąd podczas logowania');
        }
      },
    });
  }

  register() {
    this.ref.close({ register: true });
  }

  forgotPassword() {
    this.ref.close({ forgotPassword: true });
  }

  closeDialog() {
    this.ref.close();
  }
}
