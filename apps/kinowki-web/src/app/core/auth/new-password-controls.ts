import { FormControl, Validators } from '@angular/forms';

export function newPasswordControls() {
  return {
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8), Validators.maxLength(1024), Validators.pattern(/\d/)],
    }),
    confirmPassword: new FormControl('', { nonNullable: true, validators: Validators.required }),
  };
}
