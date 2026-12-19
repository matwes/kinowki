import { inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { type Observable, tap } from 'rxjs';

import type { PageDto, PageParams, SavedFlyerStatusDto } from '@kinowki/shared';
import { SessionService } from '../../core/auth/session.service';
import { applyFlyerUpdate } from '../utils/flyer-updates';
import { validFirst } from './list-query';
import { listResult } from './list-results';

type UpdateRow<T> = (row: T, saved: SavedFlyerStatusDto) => T;

export function trackById(_index: number, row: { _id: string }) {
  return row._id;
}

export function listState<T>(
  load: () => Observable<PageDto<T>>,
  updateRow?: UpdateRow<NoInfer<T>>,
  query?: () => PageParams
) {
  // Only lists containing personal flyer statuses depend on the session.
  const userId = updateRow && inject(SessionService).userId;
  const revision = signal(0);
  const page = rxResource({
    params: () => {
      userId?.();
      revision();
      return load();
    },
    stream: ({ params }) => params,
  });

  function reload() {
    // A write can finish while an earlier request is still in flight.
    if (!page.reload()) revision.update((value) => value + 1);
  }

  function saved(change: SavedFlyerStatusDto) {
    if (page.isLoading()) return reload();
    if (!updateRow || !page.hasValue()) return;
    const current = page.value();
    const data = applyFlyerUpdate(current.data, change, updateRow);
    if (data !== current.data) page.set({ ...current, data });
  }

  // Keep the paginator stable only within the same result set. Never reuse the previous rows.
  const state = linkedSignal<string | undefined, ReturnType<typeof listResult<T>>>({
    source: () => query && JSON.stringify([userId?.(), { ...query(), first: 0 }]),
    computation: (key, previous) => {
      const result = listResult(page.snapshot());
      if (key && result.loading && previous?.source === key) {
        return { ...result, totalRecords: previous.value.totalRecords };
      }
      return result;
    },
  });
  return { state: state.asReadonly(), reload, saved };
}

export function pagedList<Q extends PageParams, T>(
  query: () => Q,
  load: (params: Q) => Observable<PageDto<T>>,
  navigate: (first: number, replaceUrl: boolean) => void,
  updateRow?: UpdateRow<NoInfer<T>>
) {
  return listState(
    () => {
      const params = query();
      return load(params).pipe(
        tap(({ totalRecords }) => {
          const first = validFirst(params, totalRecords);
          if (first !== params.first) navigate(first, true);
        })
      );
    },
    updateRow,
    query
  );
}
