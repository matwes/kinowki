import { DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, first, type Observable } from 'rxjs';

export function injectSubmission<T = unknown>(errorMessage: (error: unknown) => string) {
  const destroyRef = inject(DestroyRef);
  const saving = signal(false);
  const error = signal('');

  function submit(request: Observable<T>, onSuccess: (value: T) => void) {
    if (saving()) return;
    saving.set(true);
    error.set('');
    request
      .pipe(
        first(),
        takeUntilDestroyed(destroyRef),
        finalize(() => saving.set(false))
      )
      .subscribe({
        next: onSuccess,
        error: (reason: unknown) => error.set(errorMessage(reason)),
      });
  }

  return { saving: saving.asReadonly(), error, submit };
}
