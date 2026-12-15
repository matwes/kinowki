import { computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { type Observable, tap } from 'rxjs';

import type { PageDto, PageParams } from '@kinowki/shared';
import { SessionService } from '../../core/auth/session.service';
import { listResults } from './list-results';
import { validFirst } from './list-query';

export function listState<T>(load: () => Observable<PageDto<T>>) {
  const userId = inject(SessionService).userId;
  const refresh = signal(0);
  const request = computed(() => {
    userId();
    refresh();
    return load();
  });
  const state = toSignal(listResults(toObservable(request)), { requireSync: true });
  return { state, reload: () => refresh.update((version) => version + 1) };
}

export function pagedList<Q extends PageParams, T>(
  query: () => Q,
  load: (params: Q) => Observable<PageDto<T>>,
  navigate: (first: number, replaceUrl: boolean) => void
) {
  return listState(() => {
    const params = query();
    return load(params).pipe(
      tap(({ totalRecords }) => {
        const first = validFirst(params, totalRecords);
        if (first !== params.first) navigate(first, true);
      })
    );
  });
}
