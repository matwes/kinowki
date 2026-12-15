import { Component, computed, input, linkedSignal, model, output } from '@angular/core';
import { form } from '@angular/forms/signals';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { SelectModule } from '@openng/optimus-ui/select';

import { months } from '@kinowki/shared';
import { OptimusFieldDirective } from '../../shared/directives/optimus-field.directive';
import { years } from '../../shared/utils/calendar-years';
import { categories, type CollectionQuery, type collectionStats, extraFilters, sorts } from './collection';

@Component({
  selector: 'app-collection-header',
  templateUrl: './collection-header.component.html',
  styleUrl: './collection-header.component.sass',
  imports: [InputTextModule, OptimusFieldDirective, SelectModule],
})
export class CollectionHeaderComponent {
  readonly query = input.required<CollectionQuery>();
  readonly stats = input.required<ReturnType<typeof collectionStats>>();
  readonly count = input.required<number>();
  readonly busy = input.required<boolean>();
  readonly compact = model.required<boolean>();
  readonly quick = model.required<boolean>();
  readonly changeQuery = output<Partial<CollectionQuery>>();
  readonly titleChanged = output<string>();
  readonly resetFilters = output<void>();

  readonly years = years;
  readonly months = [{ value: 0, label: 'Cały rok' }, ...months];
  readonly sorts = [...sorts];
  readonly categories = categories;
  readonly extraFilters = extraFilters;
  readonly controls = form(linkedSignal(this.query));
  readonly filtered = computed(() => {
    const { month, title, status } = this.query();
    return !!month || !!title || status !== 'all';
  });

  filter(status: CollectionQuery['status']) {
    this.changeQuery.emit({ status: this.query().status === status ? 'all' : status });
  }
}
