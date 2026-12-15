import { maxLength, minLength, pattern, required, schema, validate } from '@angular/forms/signals';

export interface NewPassword {
  password: string;
  confirmPassword: string;
}

export const newPasswordSchema = schema<NewPassword>((path) => {
  required(path.password, { message: 'Hasło jest wymagane' });
  minLength(path.password, 8, { message: 'Hasło musi mieć co najmniej 8 znaków' });
  maxLength(path.password, 1024, { message: 'Hasło może mieć najwyżej 1024 znaki' });
  pattern(path.password, /\d/, { message: 'Hasło musi zawierać przynajmniej jedną cyfrę' });
  required(path.confirmPassword);
  validate(path, ({ value }) => {
    const { password, confirmPassword } = value();
    return password === confirmPassword ? null : { kind: 'passwordsMismatch', message: 'Hasła nie są identyczne' };
  });
});
