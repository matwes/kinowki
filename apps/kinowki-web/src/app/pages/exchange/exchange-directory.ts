import { computed, debounced, inject, linkedSignal, type Signal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map, tap } from 'rxjs';

import type { ActivityCounts, ExchangeQueryDto, ExchangeSort } from '@kinowki/shared';
import { ExchangeApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { type Activity, pagedList, searchText } from '../../shared/list';
import { collectorPageSize } from './exchange-query';
import { exchangeRow } from './exchange-rows';

function collectorProfile(id: Signal<string | undefined>) {
  const api = inject(ExchangeApiService);
  const viewer = inject(SessionService).userId;
  const revision = signal(0);
  const resource = rxResource({
    params: () => {
      const collector = id();
      return collector ? { collector, viewerId: viewer(), revision: revision() } : undefined;
    },
    stream: ({ params }) =>
      api.getCollector(params.collector).pipe(map(({ data }) => exchangeRow(data, params.viewerId))),
  });
  return {
    value: computed(() => (resource.hasValue() ? resource.value() : undefined)),
    error: computed(() => {
      const error = resource.error();
      return (
        error &&
        apiErrorMessage(error, 'Nie udało się pobrać danych kolekcjonera.', {
          NOT_FOUND: 'Nie znaleziono kolekcjonera.',
        })
      );
    }),
    reload: () => {
      if (!resource.reload()) revision.update((value) => value + 1);
    },
  };
}

export function exchangeDirectory(
  activity: Signal<Activity>,
  sort: Signal<ExchangeSort>,
  selectedId: Signal<string | undefined>
) {
  const api = inject(ExchangeApiService);
  const viewer = inject(SessionService).userId;
  const search = signal('');
  const term = debounced(() => searchText(search()), 350);
  const counts = signal<ActivityCounts | undefined>(undefined);
  const filters = computed(() => {
    viewer();
    const tab = activity();
    return { name: term.value(), activity: tab === 'all' ? undefined : tab, sort: sort() };
  });
  const first = linkedSignal(() => {
    filters();
    return 0;
  });
  const query = computed<ExchangeQueryDto>(() => ({ ...filters(), first: first(), rows: collectorPageSize }));
  const directory = pagedList(
    query,
    (params) => api.getPage(params).pipe(tap((response) => counts.set(response.counts))),
    (offset) => first.set(offset)
  );

  // A deep link or a changed directory filter can put the selected user outside this page.
  const ownSelected = computed(() => selectedId() === viewer());
  const other = collectorProfile(computed(() => (ownSelected() ? undefined : selectedId())));
  // Reuse the signed-in user's detail to update the pinned row. A new page already has fresh totals.
  const patchOwn = linkedSignal(() => {
    directory.state();
    return false;
  });
  const own = collectorProfile(computed(() => (ownSelected() || patchOwn() ? (viewer() ?? undefined) : undefined)));
  const profile = computed(() => (ownSelected() ? own : other));
  const selected = computed(() => profile().value());
  const users = computed(() =>
    directory.state().data.map((user) => {
      if (user._id === viewer() && patchOwn()) return own.value() ?? exchangeRow(user, viewer());
      return exchangeRow(user, viewer());
    })
  );

  function refresh(statusChanged: boolean, matchesChanged: boolean) {
    const current = users().find((user) => user.isCurrent);
    const membershipChanged = statusChanged && !current?.recentlyActive;
    if (matchesChanged || membershipChanged || directory.state().loading) {
      directory.reload();
      if (matchesChanged || ownSelected()) profile().reload();
      return;
    }
    // The viewer is pinned, so a change to their collection size cannot affect the ordering.
    if (current) patchOwn.set(true);
    if (ownSelected() || current) own.reload();
  }
  return { ...directory, counts, users, search, first, profile, selected, refresh };
}
