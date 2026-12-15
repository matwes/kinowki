import { inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime, map, tap } from 'rxjs';

import type { PageParams } from '@kinowki/shared';
import type { QueryParams, SearchParams } from './list-query';

export function listRoute<Q extends PageParams>(read: (params: QueryParams) => Q, write: (query: Q) => SearchParams) {
  const route = inject(ActivatedRoute);
  const router = inject(Router);
  const typing = new Subject<void>();
  let pending: Partial<Q> | undefined;
  const query = toSignal(
    route.queryParamMap.pipe(
      tap(() => (pending = undefined)),
      map(read)
    ),
    { requireSync: true }
  );

  // Flush pending text together with a clicked filter. History navigation discards pending edits.
  function change(patch: Partial<Q>, replaceUrl = false) {
    const next = { ...query(), ...pending, ...patch };
    pending = undefined;
    void router.navigate([], { relativeTo: route, queryParams: write(next), replaceUrl });
  }

  typing.pipe(debounceTime(500), takeUntilDestroyed()).subscribe(() => {
    if (pending) change(pending);
  });

  return {
    query,
    change,
    filter: (patch: Partial<Q>) => change({ ...patch, first: 0 }),
    search: (patch: Partial<Q>) => {
      pending = { ...patch, first: 0 };
      typing.next();
    },
    page: (first: number, replaceUrl = false) => change({ ...query(), ...pending, first }, replaceUrl),
  };
}
