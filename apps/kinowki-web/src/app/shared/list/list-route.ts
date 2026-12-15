import { debounced, effect, inject, linkedSignal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';

import type { PageParams } from '@kinowki/shared';
import type { QueryParams, SearchParams } from './list-query';

export function queryRoute<Q>(read: (params: QueryParams) => Q, write: (query: Q) => SearchParams, delay = 500) {
  const route = inject(ActivatedRoute);
  const router = inject(Router);
  const query = toSignal(route.queryParamMap.pipe(map(read)), { requireSync: true });
  const pending = linkedSignal<Q, Partial<Q> | undefined>({ source: query, computation: () => undefined });
  const search = debounced(pending, delay);

  const draft = () => ({ ...query(), ...pending() });

  // Flush pending text with a clicked filter. Navigation invalidates older edits.
  function change(patch: Partial<Q>, replaceUrl = false) {
    const next = { ...draft(), ...patch };
    pending.set(undefined);
    void router.navigate([], { relativeTo: route, queryParams: write(next), replaceUrl });
  }

  effect(() => {
    const patch = search.value();
    if (patch && patch === pending()) untracked(() => change(patch));
  });

  return { query, change, draft, search: (patch: Partial<Q>) => pending.set(patch) };
}

export function listRoute<Q extends PageParams>(read: (params: QueryParams) => Q, write: (query: Q) => SearchParams) {
  const { query, change, draft, search } = queryRoute(read, write);
  return {
    query,
    change,
    filter: (patch: Partial<Q>) => change({ ...patch, first: 0 }),
    search: (patch: Partial<Q>) => search({ ...patch, first: 0 }),
    page: (first: number, replaceUrl = false) => change({ ...draft(), first }, replaceUrl),
  };
}
