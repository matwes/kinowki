import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { LargeFlyerDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { VisibleToDirective } from '../../directives/visible-to.directive';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { DistributorLinksComponent } from '../distributor-links.component';
import { FlyerMetadataComponent, FlyerPassportComponent } from '../flyer-passport';
import { FlyerScansComponent } from '../flyer-scans/flyer-scans.component';
import { FlyerUsersPopoverComponent } from '../flyer-users-popover';
import { UserFlyerStatusButtonComponent } from '../user-flyer-status-button';

@Component({
  selector: 'app-large-flyer',
  templateUrl: './large-flyer.component.html',
  styleUrl: './large-flyer.component.sass',
  host: { role: 'article', '[attr.aria-label]': 'flyer().filterName' },
  imports: [
    DistributorLinksComponent,
    FlyerMetadataComponent,
    FlyerPassportComponent,
    FlyerScansComponent,
    FlyerUsersPopoverComponent,
    ReleaseDatePipe,
    RouterLink,
    UserFlyerStatusButtonComponent,
    VisibleToDirective,
  ],
})
export class LargeFlyerComponent {
  readonly flyer = input.required<LargeFlyerDto>();
  readonly editDisabled = input(false);

  readonly duplicate = output<void>();
  readonly edit = output<void>();
  readonly remove = output<void>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
}
