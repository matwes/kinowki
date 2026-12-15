import { Component, input, output } from '@angular/core';
import { TableModule } from '@openng/optimus-ui/table';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { ListErrorComponent, trackById } from '../../shared/list';
import { exchangeTitle, type ExchangeRow, type ExchangeSelection } from './exchange-rows';

@Component({
  selector: 'app-collectors',
  imports: [ListErrorComponent, TableModule, TooltipModule],
  templateUrl: './collectors.component.html',
  styleUrl: './collectors.component.sass',
  host: { style: 'display: contents' },
})
export class CollectorsComponent {
  readonly users = input.required<ExchangeRow[]>();
  readonly selected = input.required<ExchangeSelection | null>();
  readonly loading = input.required<boolean>();
  readonly error = input<string>();
  readonly selectCollection = output<ExchangeSelection>();
  readonly retry = output<void>();
  readonly columns = ['collection', 'trade', 'want'] as const;
  readonly title = exchangeTitle;
  readonly trackById = trackById;
}
