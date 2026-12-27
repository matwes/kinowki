import { Component, input, linkedSignal, output } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { ToggleSwitchModule } from '@openng/optimus-ui/toggleswitch';
import { saveFlyerFilter } from './flyer-filter';

@Component({
  selector: 'app-flyer-filter',
  template: `
    <p-toggleswitch inputId="withFlyers" [formField]="field" (onChange)="change($event.checked)" />
    <label for="withFlyers">Tylko z ulotkami</label>
  `,
  styleUrl: './flyer-filter.component.sass',
  imports: [FormField, ToggleSwitchModule],
})
export class FlyerFilterComponent {
  readonly checked = input.required<boolean>();
  readonly checkedChange = output<boolean>();
  readonly field = form(linkedSignal(this.checked));

  change(checked: boolean) {
    saveFlyerFilter(checked);
    this.checkedChange.emit(checked);
  }
}
