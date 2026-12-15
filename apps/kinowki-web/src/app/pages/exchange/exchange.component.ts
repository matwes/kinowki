import { Component, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DataViewModule } from '@openng/optimus-ui/dataview';
import { SelectButtonModule } from '@openng/optimus-ui/selectbutton';
import { TableModule } from '@openng/optimus-ui/table';
import { TooltipModule } from '@openng/optimus-ui/tooltip';
import { catchError, combineLatest, forkJoin, map, of, startWith, Subject, switchMap, tap } from 'rxjs';

import type { ExchangeFlyerDto, SavedFlyerStatusDto } from '@kinowki/shared';

import { UserFlyerApiService, UserOfferApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { UserDirectoryService } from '../../core/user-directory.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { ListErrorComponent, listState, validFirst } from '../../shared/list';
import { FlyerComponent } from '../../shared/components/flyer';
import { withFlyerUpdates, updateFlyer } from '../../shared/utils/flyer-updates';
import { isMatch, readExchangePage } from './exchange-query';
import { exchangeRows, exchangeTitle, type ExchangeSelection } from './exchange-rows';

const emptyPage = { data: [] as ExchangeFlyerDto[], totalRecords: 0 };

@Component({
  selector: 'app-exchange',
  templateUrl: './exchange.component.html',
  styleUrl: './exchange.component.sass',
  imports: [
    DataViewModule,
    ListErrorComponent,
    FlyerComponent,
    ReactiveFormsModule,
    RouterLink,
    SelectButtonModule,
    TableModule,
    TooltipModule,
  ],
})
export class ExchangeComponent {
  private readonly auth = inject(SessionService);
  private readonly users = inject(UserDirectoryService);
  private readonly statuses = inject(UserFlyerApiService);
  private readonly offers = inject(UserOfferApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly reloadUsers = new Subject<void>();
  private readonly updates = new Subject<SavedFlyerStatusDto>();

  readonly rows = 20;
  readonly state = new FormControl<ExchangeSelection | null>(null);
  readonly usersError = signal<string | null>(null);
  readonly page = toSignal(
    this.route.queryParamMap.pipe(
      map(readExchangePage),
      tap(({ selection }) => this.state.setValue(selection, { emitEvent: false }))
    ),
    { requireSync: true }
  );

  readonly collectors = toSignal(
    combineLatest([toObservable(this.auth.userId), this.reloadUsers.pipe(startWith(undefined))]).pipe(
      switchMap(([userId]) => {
        this.usersError.set(null);
        return forkJoin({
          users: this.users.getCollectors(),
          offers: userId ? this.offers.getUserOffers() : of(null),
        }).pipe(
          map(({ users, offers }) => exchangeRows(users, offers?.data ?? null)),
          catchError((error: unknown) => {
            this.usersError.set(apiErrorMessage(error, 'Nie udało się pobrać użytkowników.'));
            return of([]);
          })
        );
      })
    ),
    { initialValue: [] }
  );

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
      withFlyerUpdates<ExchangeFlyerDto>(this.updates, updateFlyer),
      tap(({ totalRecords }) => {
        const next = validFirst(query, totalRecords);
        if (next !== first) this.navigate(selection, next, true);
      })
    );
  });

  constructor() {
    effect(() => {
      const selection = this.page().selection;
      if (selection && isMatch(selection.state) && !this.auth.userId()) this.navigate(null, 0, true);
    });
    this.state.valueChanges.pipe(takeUntilDestroyed()).subscribe((selection) => this.navigate(selection, 0));
  }

  changePage(first: number) {
    this.navigate(this.page().selection, first);
  }

  saved(flyer: ExchangeFlyerDto, saved: SavedFlyerStatusDto) {
    const changed = flyer.userFlyer?.status !== saved.data.status;
    if (changed) this.reloadUsers.next();
    const selection = this.page().selection;
    // Membership and pagination may change in a personal collection or a match list.
    if (changed && selection && (selection.user === saved.data.user || isMatch(selection.state))) {
      this.flyers.reload();
    } else {
      this.updates.next(saved);
    }
  }

  private navigate(selection: ExchangeSelection | null, first: number, replaceUrl = false) {
    const queryParams = selection ? { uzytkownik: selection.user, status: selection.state, p: first } : {};
    void this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl });
  }
}
