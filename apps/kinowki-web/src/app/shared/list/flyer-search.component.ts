import { Component, input, output } from '@angular/core';
import { InputTextModule } from '@openng/optimus-ui/inputtext';

@Component({
  selector: 'app-flyer-search',
  imports: [InputTextModule],
  template: `
    <input
      pInputText
      type="search"
      #search
      aria-label="Tytuł filmu"
      placeholder="Szukaj wg tytułu..."
      maxlength="250"
      [value]="value()"
      (input)="valueChange.emit(search.value)" />
    @if (filtered()) {
      <button type="button" title="Wyczyść filtry" aria-label="Wyczyść filtry" (click)="resetFilters.emit()">
        {{ count() ?? '–' }} <i class="pi pi-filter-slash" aria-hidden="true"></i>
      </button>
    }
  `,
  styleUrl: './flyer-search.component.sass',
})
export class FlyerSearchComponent {
  readonly value = input.required<string>();
  readonly filtered = input.required<boolean>();
  readonly count = input.required<number | null>();
  readonly valueChange = output<string>();
  readonly resetFilters = output<void>();
}
