import { Component, DestroyRef, inject, type OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from '@openng/optimus-ui/button';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { switchMap, tap, timer } from 'rxjs';

import { AuthApiService } from '../../core/api/auth-api.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { AuthDialogsService } from '../../layout/auth-dialogs.service';

type ActivationState = { status: 'loading' } | { status: 'success' } | { status: 'error'; message: string };

@Component({
  selector: 'app-activate',
  imports: [ButtonModule],
  providers: [DialogService, AuthDialogsService],
  template: `
    <div class="flex flex-column w-full h-full align-items-center justify-content-center text-4xl">
      @let activation = state();
      @switch (activation.status) {
        @case ('loading') {
          <p>⏳ Aktywowanie konta...</p>
        }
        @case ('success') {
          <p class="text-green-600">✅ Konto zostało aktywowane!</p>
        }
        @case ('error') {
          <p class="text-red-600">{{ activation.message }}</p>
          <p-button label="Wyślij ponownie link aktywacyjny" (onClick)="dialogs.resendActivation()" />
        }
      }
    </div>
  `,
})
export class ActivateComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  readonly dialogs = inject(AuthDialogsService);
  readonly state = signal<ActivationState>({ status: 'loading' });

  ngOnInit() {
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.state.set({ status: 'error', message: 'Brakuje tokena do aktywacji.' });
      return;
    }

    const invalidLink = 'Link aktywacyjny jest błędny lub stracił ważność.';
    this.auth
      .activate(token)
      .pipe(
        tap(() => this.state.set({ status: 'success' })),
        switchMap(() => timer(3000)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => this.router.navigate(['/ulotki']),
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
