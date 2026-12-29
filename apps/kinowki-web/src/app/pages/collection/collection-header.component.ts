import { Component, computed, input, linkedSignal, model, output } from '@angular/core';
import { form } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { SelectModule } from '@openng/optimus-ui/select';

import { months } from '@kinowki/shared';
import type { TileSize } from '../../shared/components/flyer-tile/flyer-tile.component';
import { OptimusFieldDirective } from '../../shared/directives/optimus-field.directive';
import { FlyerSearchComponent } from '../../shared/list';
import { years } from '../../shared/utils/calendar-years';
import { categories, type CollectionQuery, type collectionStats, sorts } from './collection';

@Component({
  selector: 'app-collection-header',
  templateUrl: './collection-header.component.html',
  styleUrl: './collection-header.component.sass',
  imports: [ButtonModule, FlyerSearchComponent, OptimusFieldDirective, SelectModule],
})
export class CollectionHeaderComponent {
  readonly query = input.required<CollectionQuery>();
  readonly stats = input.required<ReturnType<typeof collectionStats>>();
  readonly count = input.required<number>();
  readonly busy = input.required<boolean>();
  readonly size = model.required<TileSize>();
  readonly changeQuery = output<Partial<CollectionQuery>>();
  readonly titleChanged = output<string>();
  readonly resetFilters = output<void>();

  readonly years = years;
  readonly months = [{ value: 0, label: 'Cały rok' }, ...months];
  readonly sorts = [...sorts];
  readonly categories = categories;
  readonly controls = form(linkedSignal(this.query));
  readonly filtered = computed(() => {
    const { month, title, status } = this.query();
    return !!month || !!title || status !== 'all';
  });

  filter(status: CollectionQuery['status']) {
    this.changeQuery.emit({ status: this.query().status === status ? 'all' : status });
  }
}
