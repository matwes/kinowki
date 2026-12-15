import { Component, computed, input } from '@angular/core';
import { ButtonModule } from '@openng/optimus-ui/button';

import type { FlyerDisplayDto } from '@kinowki/shared';
import { getClassForStatus } from '../../utils/user-status-color';
import { FlyerUsersPopoverComponent } from '../flyer-users-popover';

@Component({
  selector: 'app-user-flyer-user-statuses-button',
  template: `
    <p-button
      [styleClass]="buttonClass()"
      ariaLabel="Pokaż użytkowników według statusu"
      size="small"
      [rounded]="true"
      (onClick)="usersPopover.toggle($event)">
      {{ usersCount() }}
    </p-button>
    <app-flyer-users-popover #usersPopover [flyer]="flyer()" />
  `,
  styleUrl: './user-flyer-user-statuses-button.component.sass',
  imports: [ButtonModule, FlyerUsersPopoverComponent],
})
export class UserFlyerUserStatusesButtonComponent {
  readonly flyer = input.required<FlyerDisplayDto>();
  readonly buttonClass = computed(() => getClassForStatus(this.flyer().userFlyer?.status, true));
  readonly usersCount = computed(() => this.flyer().have.length + this.flyer().trade.length);
}
