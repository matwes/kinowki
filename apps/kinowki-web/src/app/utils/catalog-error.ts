import { HttpErrorResponse } from '@angular/common/http';

export function catalogError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 409 && typeof error.error?.message === 'string') return error.error.message;
    if (error.status === 404) return 'Nie znaleziono rekordu. Odśwież listę i spróbuj ponownie.';
    if (error.status === 400) return 'Sprawdź poprawność danych w formularzu.';
  }
  return 'Nie udało się zapisać zmian. Spróbuj ponownie.';
}
