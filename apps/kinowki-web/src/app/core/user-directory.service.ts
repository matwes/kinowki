import { computed, inject, Service, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map, tap } from 'rxjs';

import type { UserNameDto } from '@kinowki/shared';
import { UserApiService } from './api/user-api.service';
import { apiErrorMessage } from './errors/api-error';

function namesById(users: UserNameDto[]): ReadonlyMap<string, string> {
  return new Map(users.map(({ _id, name }) => [_id, name]));
}

@Service()
export class UserDirectoryService {
  private readonly api = inject(UserApiService);
  private readonly requested = signal(false);
  private readonly names = rxResource({
    params: () => this.requested() || undefined,
    stream: () => this.api.getNames().pipe(map(({ data }) => namesById(data))),
  });
  readonly users = computed(() => (this.names.hasValue() ? this.names.value() : null));
  readonly error = computed(() => {
    const error = this.names.error();
    return error && apiErrorMessage(error, 'Nie udało się pobrać nazw użytkowników.');
  });

  // Reuse the directory returned by the exchange instead of fetching it for each popover.
  getCollectors() {
    return this.api.getCollectors().pipe(
      map(({ data }) => data),
      tap((users) => this.names.set(namesById(users)))
    );
  }

  loadNames() {
    if (this.names.hasValue() || this.names.isLoading()) return;
    if (this.names.error()) this.names.reload();
    else this.requested.set(true);
  }

  invalidate() {
    this.requested.set(false);
    this.names.set(undefined);
  }
}
