import { Component, input } from '@angular/core';
import type { PublicFlyerStatusesDto } from '@kinowki/shared';
import { FlyerUsersPopoverComponent } from '../flyer-users-popover';

@Component({
  selector: 'app-flyer-counts',
  imports: [FlyerUsersPopoverComponent],
  styleUrl: './flyer-counts.component.sass',
  template: `
    <button
      type="button"
      class="users"
      aria-label="Pokaż użytkowników według statusu"
      aria-haspopup="dialog"
      [attr.aria-expanded]="users.popover.visible()"
      (click)="users.toggle($event)">
      <span><i class="pi pi-check"></i>{{ flyer().have.length }}</span>
      <span><i class="pi pi-arrow-right-arrow-left"></i>{{ flyer().trade.length }}</span>
      <span><i class="pi pi-search"></i>{{ flyer().want.length }}</span>
    </button>
    <app-flyer-users-popover #users [flyer]="flyer()" />
  `,
})
export class FlyerCountsComponent {
  readonly flyer = input.required<PublicFlyerStatusesDto>();
}
