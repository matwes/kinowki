import { computed, Directive, input } from '@angular/core';

import type { UserFlyerDto } from '@kinowki/shared';

import { getClassForStatus } from '../../utils/user-status-color';

@Directive({
  selector: '[appUserFlyerStatusClass]',
  host: { '[class]': 'statusClass()' },
})
export class UserFlyerStatusClassDirective {
  readonly status = input.required<UserFlyerDto | undefined>({ alias: 'appUserFlyerStatusClass' });
  readonly statusClass = computed(() => getClassForStatus(this.status()?.status));
}
