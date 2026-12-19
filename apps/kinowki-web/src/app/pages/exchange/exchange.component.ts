import { Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DataViewModule } from '@openng/optimus-ui/dataview';
import { forkJoin, map, of, tap } from 'rxjs';

import type { ExchangeFlyerDto, SavedFlyerStatusDto } from '@kinowki/shared';

import { UserFlyerApiService, UserOfferApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { UserDirectoryService } from '../../core/user-directory.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { ListErrorComponent, listState, queryRoute, validFirst } from '../../shared/list';
import { FlyerTileComponent } from '../../shared/components/flyer-tile/flyer-tile.component';
import { updateFlyer } from '../../shared/utils/flyer-updates';
import { CollectorsComponent } from './collectors.component';
import { exchangePageSize, isMatch, readExchangePage, writeExchangePage } from './exchange-query';
import { exchangeRows, exchangeTitle, type ExchangeSelection } from './exchange-rows';

const emptyPage = { data: [] as ExchangeFlyerDto[], totalRecords: 0 };

@Component({
  selector: 'app-exchange',
  templateUrl: './exchange.component.html',
  styleUrl: './exchange.component.sass',
  imports: [CollectorsComponent, DataViewModule, FlyerTileComponent, ListErrorComponent],
})
export class ExchangeComponent {
  private readonly auth = inject(SessionService);
  private readonly users = inject(UserDirectoryService);
  private readonly statuses = inject(UserFlyerApiService);
  private readonly offers = inject(UserOfferApiService);
  readonly route = queryRoute(readExchangePage, writeExchangePage);

  readonly rows = exchangePageSize;
  // The directory filter does not change the open selection or reload its flyers.
  readonly page = computed(
    () => {
      const { selection, first } = this.route.query();
      return { selection, first };
    },
    {
      equal: (a, b) =>
        a.first === b.first && a.selection?.user === b.selection?.user && a.selection?.state === b.selection?.state,
    }
  );
  private readonly revision = signal(0);
  readonly directory = rxResource({
    params: () => ({ userId: this.auth.userId(), revision: this.revision() }),
    stream: ({ params: { userId } }) =>
      forkJoin({
        users: this.users.getCollectors(),
        offers: userId ? this.offers.getUserOffers() : of(null),
      }).pipe(map(({ users, offers }) => exchangeRows(users, offers?.data ?? null))),
  });
  readonly collectors = computed(() => (this.directory.hasValue() ? this.directory.value() : []));
  readonly visibleCollectors = computed(() => {
    const { activity } = this.route.query();
    const rows = this.collectors();
    return activity === 'all' ? rows : rows.filter((row) => row.recentlyActive === (activity === 'active'));
  });
  readonly usersError = computed(() => {
    const error = this.directory.error();
    return error && apiErrorMessage(error, 'Nie udało się pobrać użytkowników.');
  });

  readonly flyersTitle = computed(() => {
    const selection = this.page().selection;
    const selected = this.collectors().find((user) => user._id === selection?.user);
    return exchangeTitle(selection, selected?.name);
  });

  readonly flyers = listState(() => {
    const { selection, first } = this.page();
    if (!selection) return of(emptyPage);
    if (!this.auth.userId() && isMatch(selection.state)) {
      return of(emptyPage);
    }
    const query = { ...selection, first, rows: this.rows };
    return this.statuses.getFlyers(query).pipe(
      tap(({ totalRecords }) => {
        const next = validFirst(query, totalRecords);
        if (next !== first) this.navigate(selection, next, true);
      })
    );
  }, updateFlyer);

  constructor() {
    effect(() => {
      const selection = this.page().selection;
      if (selection && isMatch(selection.state) && !this.auth.userId()) this.navigate(null, 0, true);
    });
  }

  changePage(first: number) {
    this.navigate(this.page().selection, first);
  }

  saved(flyer: ExchangeFlyerDto, saved: SavedFlyerStatusDto) {
    const changed = flyer.userFlyer?.status !== saved.data.status;
    if (changed && !this.directory.reload()) this.revision.update((value) => value + 1);
    const selection = this.page().selection;
    // Membership and pagination may change in a personal collection or a match list.
    if (changed && selection && (selection.user === saved.data.user || isMatch(selection.state))) {
      this.flyers.reload();
    } else {
      this.flyers.saved(saved);
    }
  }

  navigate(selection: ExchangeSelection | null, first: number, replaceUrl = false) {
    this.route.change({ selection, first }, replaceUrl);
  }
}
