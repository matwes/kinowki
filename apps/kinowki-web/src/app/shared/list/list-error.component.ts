import { Component, input, output } from '@angular/core';
import { ButtonModule } from '@openng/optimus-ui/button';

@Component({
  selector: 'app-list-error',
  imports: [ButtonModule],
  template: `
    <div role="alert" class="flex flex-wrap align-items-center justify-content-center gap-2 p-2">
      {{ message() }}
      <p-button type="button" label="Spróbuj ponownie" severity="secondary" size="small" (onClick)="retry.emit()" />
    </div>
  `,
})
export class ListErrorComponent {
  readonly message = input.required<string>();
  readonly retry = output<void>();
}
