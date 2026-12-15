import { DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, type Observable } from 'rxjs';

export function injectSubmission<T = unknown>(errorMessage: (error: unknown) => string) {
  const destroyRef = inject(DestroyRef);
  const saving = signal(false);
  const error = signal('');

  async function submit(request: Observable<T>, onSuccess: (value: T) => void) {
    if (saving() || destroyRef.destroyed) return;
    saving.set(true);
    error.set('');
    let value: T;
    try {
      value = await firstValueFrom(request.pipe(takeUntilDestroyed(destroyRef)));
    } catch (reason) {
      if (!destroyRef.destroyed) error.set(errorMessage(reason));
      return;
    } finally {
      saving.set(false);
    }
    if (!destroyRef.destroyed) onSuccess(value);
  }

  return { saving: saving.asReadonly(), error, submit };
}
