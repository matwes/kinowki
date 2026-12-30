import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { TableModule } from '@openng/optimus-ui/table';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { UserFlyerFilter } from '@kinowki/shared';
import {
  type Activity,
  ActivityFilterComponent,
  ListErrorComponent,
  trackById,
  ScrollHeaderDirective,
} from '../../shared/list';
import { isMatch } from './exchange-query';
import {
  searchCollectors,
  sortOptions,
  type ExchangeRow,
  type ExchangeSelection,
  type ExchangeSort,
} from './exchange-rows';

@Component({
  selector: 'app-collectors',
  imports: [
    ScrollHeaderDirective,
    ActivityFilterComponent,
    InputTextModule,
    ListErrorComponent,
    TableModule,
    TooltipModule,
  ],
  templateUrl: './collectors.component.html',
  styleUrl: './collectors.component.sass',
})
export class CollectorsComponent {
  readonly activity = input.required<Activity>();
  readonly activityChange = output<Activity>();
  readonly users = input.required<ExchangeRow[]>();
  readonly selected = input.required<ExchangeSelection | null>();
  readonly loading = input.required<boolean>();
  readonly error = input<string>();
  readonly personal = input.required<boolean>();
  readonly sort = input.required<ExchangeSort>();
  readonly sortChange = output<ExchangeSort>();
  readonly selectCollection = output<ExchangeSelection>();
  readonly retry = output<void>();
  readonly pageSize = 15;
  readonly trackById = trackById;
  readonly isMatch = isMatch;
  readonly have = UserFlyerFilter.HAVE;
  readonly options = computed(() => sortOptions(this.personal()));
  readonly sortLabel = computed(() => this.options().find((item) => item.value === this.sort())?.label);
  readonly search = signal('');
  readonly showHelp = signal(false);
  private readonly found = computed(() => searchCollectors(this.users(), this.search()));
  readonly counts = computed(() => {
    const all = this.found().length;
    const active = this.found().filter((user) => user.recentlyActive).length;
    return { all, active, archive: all - active };
  });
  readonly visible = computed(() => {
    const activity = this.activity();
    return activity === 'all'
      ? this.found()
      : this.found().filter((user) => user.recentlyActive === (activity === 'active'));
  });
  readonly first = linkedSignal(() => {
    this.activity();
    this.sort();
    this.search();
    return 0;
  });

  changeSort(value: string) {
    const option = this.options().find((item) => item.value === value);
    if (option) this.sortChange.emit(option.value);
  }

  select(user: string, state: UserFlyerFilter) {
    const current = this.selected();
    if (current?.user !== user || current.state !== state) this.selectCollection.emit({ user, state });
  }
}
