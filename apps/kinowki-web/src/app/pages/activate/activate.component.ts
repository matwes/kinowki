import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { switchMap, tap, timer } from 'rxjs';

import { AuthApiService } from '../../core/api/auth-api.service';
import { apiErrorMessage } from '../../core/errors/api-error';

type ActivationState = { status: 'loading' } | { status: 'success' } | { status: 'error'; message: string };

@Component({
  selector: 'app-activate',
  templateUrl: './activate.component.html',
})
export class ActivateComponent {
  readonly state = signal<ActivationState>({ status: 'loading' });

  constructor() {
    const token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
    if (!token) {
      this.state.set({ status: 'error', message: 'Brakuje tokena do aktywacji.' });
      return;
    }

    const router = inject(Router);
    const invalidLink = 'Link aktywacyjny jest błędny lub stracił ważność.';
    inject(AuthApiService)
      .activate(token)
      .pipe(
        tap(() => this.state.set({ status: 'success' })),
        switchMap(() => timer(3000)),
        takeUntilDestroyed()
      )
      .subscribe({
        next: () => router.navigate(['/ulotki']),
        error: (error: unknown) =>
          this.state.set({
            status: 'error',
            message: apiErrorMessage(error, 'Nie udało się aktywować konta. Spróbuj ponownie.', {
              INVALID_REQUEST: invalidLink,
              UNAUTHORIZED: invalidLink,
              NOT_FOUND: invalidLink,
            }),
          }),
      });
  }
}
