import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { map, tap, type Subscription } from 'rxjs';

import type { UserNameDto } from '@kinowki/shared';

import { UserApiService } from './api/user-api.service';
import { apiErrorMessage } from './errors/api-error';

@Injectable({ providedIn: 'root' })
export class UserDirectoryService {
  private readonly api = inject(UserApiService);
  private readonly destroyRef = inject(DestroyRef);
  private pending?: Subscription;
  private readonly names = signal<ReadonlyMap<string, string> | null>(null);
  readonly users = this.names.asReadonly();
  readonly error = signal<string | null>(null);

  // The exchange already returns all names. Other screens fetch them on the first popover opening.
  getCollectors() {
    return this.api.getCollectors().pipe(
      map(({ data }) => data),
      tap((users) => this.remember(users))
    );
  }

  loadNames() {
    if (this.names() || (this.pending && !this.pending.closed)) return;
    this.error.set(null);
    this.pending = this.api
      .getNames()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => this.remember(data),
        error: (error: unknown) => this.error.set(apiErrorMessage(error, 'Nie udało się pobrać nazw użytkowników.')),
      });
  }

  invalidate() {
    this.pending?.unsubscribe();
    this.names.set(null);
    this.error.set(null);
  }

  private remember(users: UserNameDto[]) {
    this.pending?.unsubscribe();
    this.error.set(null);
    this.names.set(new Map(users.map(({ _id, name }) => [_id, name])));
  }
}
