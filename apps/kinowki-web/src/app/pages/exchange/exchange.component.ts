import { Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { MenuItem } from '@openng/optimus-ui/api';
import { DataViewModule } from '@openng/optimus-ui/dataview';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { MenuModule } from '@openng/optimus-ui/menu';
import { forkJoin, of } from 'rxjs';

import { type ExchangeFlyerDto, type SavedFlyerStatusDto, UserFlyerFilter } from '@kinowki/shared';

import { UserFlyerApiService, UserOfferApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { UserDirectoryService } from '../../core/user-directory.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { ListErrorComponent, pagedList, queryRoute, ScrollHeaderDirective } from '../../shared/list';
import { FlyerTileComponent } from '../../shared/components/flyer-tile/flyer-tile.component';
import { updateFlyer } from '../../shared/utils/flyer-updates';
import { readPreference, savePreference } from '../../shared/utils/preferences';
import { FlyerDialogService } from '../flyers/flyer-dialog';
import { CollectorsComponent } from './collectors.component';
import { exchangePageSize, isMatch, readExchangePage, requiresLogin, writeExchangePage } from './exchange-query';
import { exchangeRows, readExchangeSort, type ExchangeSort, type ExchangeSelection } from './exchange-rows';

const emptyPage = { data: [] as ExchangeFlyerDto[], totalRecords: 0 };

@Component({
  providers: [DialogService, FlyerDialogService],
  selector: 'app-exchange',
  templateUrl: './exchange.component.html',
  styleUrl: './exchange.component.sass',
  imports: [
    ScrollHeaderDirective,
    CollectorsComponent,
    DataViewModule,
    MenuModule,
    FlyerTileComponent,
    ListErrorComponent,
  ],
})
export class ExchangeComponent {
  private readonly auth = inject(SessionService);
  private readonly users = inject(UserDirectoryService);
  private readonly statuses = inject(UserFlyerApiService);
  private readonly offers = inject(UserOfferApiService);
  readonly route = queryRoute(readExchangePage, writeExchangePage);

  readonly personal = this.auth.isLoggedIn;
  private readonly sortKey = computed(() => 'exchange-sort:' + (this.auth.userId() ?? 'guest'));
  readonly sort = linkedSignal(() => readExchangeSort(readPreference(this.sortKey()), this.personal()));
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
      }),
  });
  readonly collectors = computed(() => {
    if (!this.directory.hasValue()) return [];
    const { users, offers } = this.directory.value();
    return exchangeRows(users, offers?.data ?? null, this.sort());
  });
  readonly usersError = computed(() => {
    const error = this.directory.error();
    return error && apiErrorMessage(error, 'Nie udało się pobrać użytkowników.');
  });

  readonly selected = computed(() => {
    const id = this.page().selection?.user;
    return this.collectors().find((user) => user._id === id);
  });

  readonly selectedOther = computed(() =>
    this.selected()?.other.find((tab) => tab.state === this.page().selection?.state)
  );
  readonly otherItems = computed<MenuItem[]>(() => {
    const user = this.selected();
    if (!user) return [];
    return user.other.map(({ label, state, count }) => ({
      label,
      labelClass: 'flex-auto',
      badge: String(count),
      badgeStyleClass: 'p-badge-secondary',
      icon: this.selectedOther()?.state === state ? 'pi pi-check' : undefined,
      command: () => {
        if (this.page().selection?.state !== state) this.navigate({ user: user._id, state }, 0);
      },
    }));
  });

  readonly flyers = pagedList(
    this.page,
    ({ selection, first, rows }) => {
      if (!selection || (!this.auth.userId() && requiresLogin(selection.state))) return of(emptyPage);
      return this.statuses.getFlyers({ ...selection, first, rows });
    },
    (first, replaceUrl) => this.changePage(first, replaceUrl),
    updateFlyer
  );

  constructor() {
    inject(FlyerDialogService).onSaved(this.flyers.reload);
    effect(() => {
      const selection = this.page().selection;
      if (selection && requiresLogin(selection.state) && !this.auth.userId()) this.navigate(null, 0, true);
    });
  }

  changeSort(sort: ExchangeSort) {
    this.sort.set(sort);
    savePreference(this.sortKey(), sort);
  }

  changePage(first: number, replaceUrl = false) {
    this.navigate(this.page().selection, first, replaceUrl);
  }

  saved(flyer: ExchangeFlyerDto, saved: SavedFlyerStatusDto) {
    const changed = flyer.userFlyer?.status !== saved.data.status;
    const collectionChanged = flyer.userFlyer?.inCollection !== saved.data.inCollection;
    if ((changed || collectionChanged) && !this.directory.reload()) this.revision.update((value) => value + 1);
    const selection = this.page().selection;
    // Membership and pagination may change in a personal collection or a match list.
    const ownList = selection?.user === saved.data.user;
    if (
      (changed && selection && (ownList || isMatch(selection.state))) ||
      (collectionChanged && ownList && selection?.state === UserFlyerFilter.HAVE)
    ) {
      this.flyers.reload();
    } else {
      this.flyers.saved(saved);
    }
  }

  navigate(selection: ExchangeSelection | null, first: number, replaceUrl = false) {
    this.route.change({ selection, first }, replaceUrl);
  }
}
