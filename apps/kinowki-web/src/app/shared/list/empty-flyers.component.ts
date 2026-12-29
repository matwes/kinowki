import { Component, input, output } from '@angular/core';
import { ButtonModule } from '@openng/optimus-ui/button';

@Component({
  selector: 'app-empty-flyers',
  imports: [ButtonModule],
  template: `
    <div role="status" class="flex flex-column align-items-center gap-2 p-4 text-color-secondary">
      <span>Nie znaleziono pasujących ulotek</span>
      @if (filtered()) {
        <p-button label="Wyczyść filtry" icon="pi pi-filter-slash" [text]="true" (onClick)="resetFilters.emit()" />
      }
    </div>
  `,
})
export class EmptyFlyersComponent {
  readonly filtered = input.required<boolean>();
  readonly resetFilters = output<void>();
}
