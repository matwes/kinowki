import { Component, computed, input } from '@angular/core';
import { ButtonModule } from '@openng/optimus-ui/button';

import { FlyerDisplayDto } from '@kinowki/shared';
import { getClassForStatus } from '../../utils/user-status-color';
import { FlyerUsersPopoverComponent } from '../flyer-users-popover';

@Component({
  selector: 'app-user-flyer-user-statuses-button',
  templateUrl: './user-flyer-user-statuses-button.component.html',
  styleUrl: './user-flyer-user-statuses-button.component.sass',
  imports: [ButtonModule, FlyerUsersPopoverComponent],
})
export class UserFlyerUserStatusesButtonComponent {
  flyer = input.required<FlyerDisplayDto>();

  buttonClass = computed(() => getClassForStatus(this.flyer().userFlyer?.status, true));
  usersCount = computed(() => {
    const flyer = this.flyer();
    return flyer.have.length + flyer.trade.length;
  });
}
