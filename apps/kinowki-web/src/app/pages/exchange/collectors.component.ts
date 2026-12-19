import { Component, input, output } from '@angular/core';
import { TableModule } from '@openng/optimus-ui/table';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import {
  type Activity,
  ActivityFilterComponent,
  ListErrorComponent,
  trackById,
  ScrollHeaderDirective,
} from '../../shared/list';
import { exchangeTitle, type ExchangeRow, type ExchangeSelection } from './exchange-rows';

@Component({
  selector: 'app-collectors',
  imports: [ActivityFilterComponent, ListErrorComponent, ScrollHeaderDirective, TableModule, TooltipModule],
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
  readonly selectCollection = output<ExchangeSelection>();
  readonly retry = output<void>();
  readonly columns = [
    { key: 'collection', label: 'Kolekcja' },
    { key: 'trade', label: 'Wymiana' },
    { key: 'want', label: 'Poszukiwane' },
  ] as const;
  readonly title = exchangeTitle;
  readonly trackById = trackById;
}
