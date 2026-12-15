import { catchError, type Observable, of, retry, throwError, timeout, TimeoutError, timer } from 'rxjs';

function statusOf(error: unknown) {
  return error && typeof error === 'object' && 'status' in error && typeof error.status === 'number'
    ? error.status
    : undefined;
}

// Only the idempotent session probe is retried. A failed probe is not proof of logout.
export function checkSession<T>(request: Observable<T>) {
  return request.pipe(
    timeout(5000),
    retry({
      count: 1,
      delay: (error: unknown) => {
        const status = statusOf(error);
        return error instanceof TimeoutError || status === 0 || (status !== undefined && status >= 500)
          ? timer(500)
          : throwError(() => error);
      },
    }),
    catchError((error: unknown) => of(statusOf(error) === 401 ? null : ('unavailable' as const)))
  );
}
