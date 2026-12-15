import { apiErrorMessage } from './api-error';

describe('API error messages', () => {
  it('distinguishes duplicate keys from catalogue conflicts with the same HTTP status', () => {
    const message = 'Ta premiera jest już przypisana do ulotki.';
    expect(apiErrorMessage({ status: 409, error: { code: 'CONFLICT', message } })).toBe(message);
    expect(apiErrorMessage({ status: 409, error: { code: 'DUPLICATE_KEY', message } })).toBe(
      'Rekord o podanych danych już istnieje.'
    );
  });

  it('uses the operation-specific explanation even if only an HTTP status is available', () => {
    expect(apiErrorMessage({ status: 401 }, undefined, { UNAUTHORIZED: 'Niepoprawne hasło' })).toBe(
      'Niepoprawne hasło'
    );
  });

  it('does not expose internal messages or HTML from a proxy', () => {
    expect(apiErrorMessage({ status: 500, error: { code: 'INTERNAL_ERROR', message: 'stacktrace' } })).not.toContain(
      'stacktrace'
    );
    expect(apiErrorMessage({ status: 502, error: '<html>' }, 'Błąd')).toBe('Błąd');
    expect(apiErrorMessage({ status: 502, error: { code: 'constructor' } }, 'Błąd')).toBe('Błąd');
    expect(apiErrorMessage(null, 'Błąd')).toBe('Błąd');
  });
});
