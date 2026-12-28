import { Component, input, output } from '@angular/core';

import type { Activity } from './list-query';

@Component({
  selector: 'app-activity-filter',
  styleUrl: './activity-filter.component.sass',
  host: { role: 'group' },
  template: `
    @for (filter of filters; track filter.value) {
      <button
        type="button"
        [attr.aria-pressed]="activity() === filter.value"
        (click)="activity() !== filter.value && activityChange.emit(filter.value)">
        {{ filter.label }}
        @if (counts(); as stats) {
          <small aria-hidden="true">{{ stats[filter.value] }}</small>
        }
      </button>
    }
  `,
})
export class ActivityFilterComponent {
  readonly counts = input<Record<Activity, number>>();
  readonly activity = input.required<Activity>();
  readonly activityChange = output<Activity>();
  readonly filters = [
    { label: 'Aktywni', value: 'active' },
    { label: 'Nieaktywni', value: 'archive' },
    { label: 'Wszyscy', value: 'all' },
  ] as const;
}
