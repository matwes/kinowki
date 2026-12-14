import { HttpClient, type HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { switchMap, tap, timer } from 'rxjs';

import { environment } from '../../../environments/environment';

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
    inject(HttpClient)
      .post(`${environment.apiUrl}/auth/activate`, { token })
      .pipe(
        tap(() => this.state.set({ status: 'success' })),
        switchMap(() => timer(3000)),
        takeUntilDestroyed()
      )
      .subscribe({
        next: () => router.navigate(['/ulotki']),
        error: (err: HttpErrorResponse) =>
          this.state.set({
            status: 'error',
            message: err.error?.message || 'Link aktywacyjny jest błędny lub stracił ważność.',
          }),
      });
  }
}
