import { Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { DataViewModule } from '@openng/optimus-ui/dataview';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { forkJoin, map, of } from 'rxjs';

import type { ExchangeFlyerDto, SavedFlyerStatusDto } from '@kinowki/shared';

import { UserFlyerApiService, UserOfferApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { UserDirectoryService } from '../../core/user-directory.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { ListErrorComponent, pagedList, queryRoute, ScrollHeaderDirective } from '../../shared/list';
import { FlyerTileComponent } from '../../shared/components/flyer-tile/flyer-tile.component';
import { updateFlyer } from '../../shared/utils/flyer-updates';
import { FlyerDialogService } from '../flyers/flyer-dialog';
import { CollectorsComponent } from './collectors.component';
import { exchangePageSize, isMatch, readExchangePage, writeExchangePage } from './exchange-query';
import { exchangeRows, exchangeTitle, type ExchangeSelection } from './exchange-rows';

const emptyPage = { data: [] as ExchangeFlyerDto[], totalRecords: 0 };

@Component({
  providers: [DialogService, FlyerDialogService],
  selector: 'app-exchange',
  templateUrl: './exchange.component.html',
  styleUrl: './exchange.component.sass',
  imports: [ScrollHeaderDirective, CollectorsComponent, DataViewModule, FlyerTileComponent, ListErrorComponent],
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
      return { selection, first, rows: this.rows };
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

  readonly flyers = pagedList(
    this.page,
    ({ selection, first, rows }) => {
      if (!selection || (!this.auth.userId() && isMatch(selection.state))) return of(emptyPage);
      return this.statuses.getFlyers({ ...selection, first, rows });
    },
    (first, replaceUrl) => this.changePage(first, replaceUrl),
    updateFlyer
  );

  constructor() {
    inject(FlyerDialogService).onSaved(this.flyers.reload);
    effect(() => {
      const selection = this.page().selection;
      if (selection && isMatch(selection.state) && !this.auth.userId()) this.navigate(null, 0, true);
    });
  }

  changePage(first: number, replaceUrl = false) {
    this.navigate(this.page().selection, first, replaceUrl);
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
