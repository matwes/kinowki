import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, type ParamMap, Router, RouterLink } from '@angular/router';
import { DataViewModule } from '@openng/optimus-ui/dataview';
import { SelectButtonModule } from '@openng/optimus-ui/selectbutton';
import { TableModule } from '@openng/optimus-ui/table';
import { TooltipModule } from '@openng/optimus-ui/tooltip';
import { catchError, combineLatest, forkJoin, map, of, startWith, Subject, switchMap, tap } from 'rxjs';

import { UserFlyerFilter, type ExchangeFlyerDto, type SavedFlyerStatusDto } from '@kinowki/shared';

import { AuthService, UserFlyerService, UserOfferService, UserService } from '../../services';
import { FlyerComponent } from '../../utils/flyer';
import { withFlyerUpdates, updateFlyer } from '../../utils/flyer-updates';
import { exchangeRows, exchangeTitle, type ExchangeSelection } from './exchange-rows';

const emptyPage = { data: [] as ExchangeFlyerDto[], totalRecords: 0 };

function readPage(params: ParamMap) {
  const user = params.get('uzytkownik');
  const state = Object.values(UserFlyerFilter).find((filter) => filter === params.get('status'));
  const offset = Number(params.get('p'));
  const first = Number.isInteger(offset) && offset >= 0 && offset <= 1000000 ? offset : 0;
  const selection = user && /^[a-f\d]{24}$/i.test(user) && state ? { user, state } : null;
  return { selection, first: selection ? first : 0 };
}

@Component({
  selector: 'app-exchange',
  templateUrl: './exchange.component.html',
  styleUrl: './exchange.component.sass',
  imports: [
    DataViewModule,
    FlyerComponent,
    ReactiveFormsModule,
    RouterLink,
    SelectButtonModule,
    TableModule,
    TooltipModule,
  ],
})
export class ExchangeComponent {
  private readonly auth = inject(AuthService);
  private readonly users = inject(UserService);
  private readonly statuses = inject(UserFlyerService);
  private readonly offers = inject(UserOfferService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly reloadUsers = new Subject<void>();
  private readonly updates = new Subject<SavedFlyerStatusDto>();
  private readonly reloadPage = new Subject<void>();

  readonly rows = 20;
  readonly state = new FormControl<ExchangeSelection | null>(null);
  readonly usersError = signal(false);
  readonly pageError = signal(false);
  readonly page = toSignal(
    this.route.queryParamMap.pipe(
      map(readPage),
      tap(({ selection }) => this.state.setValue(selection, { emitEvent: false }))
    ),
    { requireSync: true }
  );

  readonly collectors = toSignal(
    combineLatest([toObservable(this.auth.isLoggedIn), this.reloadUsers.pipe(startWith(undefined))]).pipe(
      switchMap(([loggedIn]) => {
        this.usersError.set(false);
        return forkJoin({
          users: this.users.getCollectors(),
          offers: loggedIn ? this.offers.getUserOffers() : of(null),
        }).pipe(
          map(({ users, offers }) => exchangeRows(users, offers?.data ?? null)),
          catchError(() => {
            this.usersError.set(true);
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

  readonly flyers = toSignal(
    combineLatest([toObservable(this.page), this.reloadPage.pipe(startWith(undefined))]).pipe(
      switchMap(([{ selection, first }]) => {
        this.pageError.set(false);
        if (!selection) return of(emptyPage);
        return this.statuses.getFlyers({ ...selection, first, rows: this.rows }).pipe(
          withFlyerUpdates<ExchangeFlyerDto>(this.updates, updateFlyer),
          tap(({ totalRecords }) => {
            // A status change can remove the last match on the current page.
            if (first && first >= totalRecords) {
              const last = Math.max(0, Math.ceil(totalRecords / this.rows) - 1);
              this.navigate(selection, last * this.rows, true);
            }
          }),
          catchError(() => {
            this.pageError.set(true);
            return of(emptyPage);
          })
        );
      })
    ),
    { initialValue: emptyPage }
  );

  constructor() {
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
    if (
      changed &&
      (selection?.user === saved.data.user ||
        selection?.state === UserFlyerFilter.TRADE_MATCH ||
        selection?.state === UserFlyerFilter.WANT_MATCH)
    ) {
      this.reloadPage.next();
    } else {
      this.updates.next(saved);
    }
  }

  private navigate(selection: ExchangeSelection | null, first: number, replaceUrl = false) {
    const queryParams = selection ? { uzytkownik: selection.user, status: selection.state, p: first } : {};
    void this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl });
  }
}
