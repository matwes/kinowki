import { defer, firstValueFrom, NEVER, of, throwError } from 'rxjs';

import { checkSession } from './session-check';

describe('session restoration', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([0, 503])('recovers after a transient HTTP %i', async (status) => {
    let first = true;
    const request = defer(() => {
      if (!first) return of('member');
      first = false;
      return throwError(() => ({ status }));
    });
    const result = firstValueFrom(checkSession(request));
    await jest.runAllTimersAsync();
    await expect(result).resolves.toBe('member');
  });

  it.each([401, 403, 429])('does not retry HTTP %i and only accepts a 401 as logout', async (status) => {
    const send = jest.fn(() => throwError(() => ({ status })));
    await expect(firstValueFrom(checkSession(defer(send)))).resolves.toBe(status === 401 ? null : 'unavailable');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('limits requests when the server does not respond', async () => {
    const send = jest.fn(() => NEVER);
    const result = firstValueFrom(checkSession(defer(send)));
    await jest.advanceTimersByTimeAsync(10500);
    await expect(result).resolves.toBe('unavailable');
    expect(send).toHaveBeenCalledTimes(2);
  });
});
