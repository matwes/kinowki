import type { ApiErrorCode } from '@kinowki/shared';

const messages: Record<ApiErrorCode, string> = {
  INVALID_REQUEST: 'Sprawdź poprawność wprowadzonych danych.',
  UNAUTHORIZED: 'Zaloguj się, aby kontynuować.',
  FORBIDDEN: 'Nie masz uprawnień do wykonania tej operacji.',
  NOT_FOUND: 'Nie znaleziono rekordu. Odśwież listę i spróbuj ponownie.',
  CONFLICT: 'Dane uległy zmianie. Odśwież listę i spróbuj ponownie.',
  DUPLICATE_KEY: 'Rekord o podanych danych już istnieje.',
  RATE_LIMITED: 'Za dużo prób. Spróbuj ponownie później.',
  REQUEST_FAILED: 'Nie udało się wykonać operacji. Spróbuj ponownie.',
  INTERNAL_ERROR: 'Wystąpił błąd serwera. Spróbuj ponownie później.',
  SERVICE_UNAVAILABLE: 'Usługa jest chwilowo niedostępna. Spróbuj ponownie później.',
};

const statusCodes: Partial<Record<number, ApiErrorCode>> = {
  400: 'INVALID_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'RATE_LIMITED',
  500: 'INTERNAL_ERROR',
  503: 'SERVICE_UNAVAILABLE',
};

function isApiCode(code: unknown): code is ApiErrorCode {
  return typeof code === 'string' && Object.hasOwn(messages, code);
}

export function apiErrorMessage(
  error: unknown,
  fallback = messages.REQUEST_FAILED,
  overrides: Partial<Record<ApiErrorCode, string>> = {}
): string {
  if (!error || typeof error !== 'object' || !('status' in error) || typeof error.status !== 'number') return fallback;
  if (error.status === 0) return 'Sprawdź połączenie z internetem i spróbuj ponownie.';
  const body: unknown = 'error' in error ? error.error : undefined;
  const response = body && typeof body === 'object' ? body : null;
  const code = response && 'code' in response && isApiCode(response.code) ? response.code : statusCodes[error.status];
  if (!code) return fallback;
  if (overrides[code]) return overrides[code];
  // Only catalogue conflicts carry an actionable message intended for the user.
  if (
    code === 'CONFLICT' &&
    error.status === 409 &&
    response &&
    'message' in response &&
    typeof response.message === 'string' &&
    response.message.trim()
  )
    return response.message;
  return messages[code];
}
