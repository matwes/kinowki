import { Component, computed, input, output, signal } from '@angular/core';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { TableModule } from '@openng/optimus-ui/table';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { type ActivityCounts, type ExchangeSort, UserFlyerFilter } from '@kinowki/shared';
import {
  type Activity,
  ActivityFilterComponent,
  ListErrorComponent,
  trackById,
  ScrollHeaderDirective,
} from '../../shared/list';
import { collectorPageSize, isMatch } from './exchange-query';
import { sortOptions, type ExchangeRow, type ExchangeSelection } from './exchange-rows';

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
  readonly error = input<string | null>();
  readonly personal = input.required<boolean>();
  readonly sort = input.required<ExchangeSort>();
  readonly sortChange = output<ExchangeSort>();
  readonly selectCollection = output<ExchangeSelection>();
  readonly retry = output<void>();
  readonly first = input.required<number>();
  readonly totalRecords = input.required<number>();
  readonly counts = input<ActivityCounts>();
  readonly changePage = output<number>();
  readonly searchChange = output<string>();
  readonly pageSize = collectorPageSize;
  readonly trackById = trackById;
  readonly isMatch = isMatch;
  readonly have = UserFlyerFilter.HAVE;
  readonly options = computed(() => sortOptions(this.personal()));
  readonly sortLabel = computed(() => this.options().find((item) => item.value === this.sort())?.label);
  readonly showHelp = signal(false);

  changeSort(value: string) {
    const option = this.options().find((item) => item.value === value);
    if (option) this.sortChange.emit(option.value);
  }

  select(user: string, state: UserFlyerFilter) {
    const current = this.selected();
    if (current?.user !== user || current.state !== state) this.selectCollection.emit({ user, state });
  }
}
