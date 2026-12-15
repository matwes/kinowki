import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { type CollectionFlyerDto, FlyerOrientation, flyerSizeMap } from '@kinowki/shared';
import { FlyerScansComponent } from '../../shared/components/flyer-scans/flyer-scans.component';
import { FlyerUsersPopoverComponent } from '../../shared/components/flyer-users-popover';
import {
  type FlyerStatusSubmission,
  UserFlyerStatusButtonComponent,
} from '../../shared/components/user-flyer-status-button';
import { statusOptions } from '../../shared/components/user-flyer-status-button/status-editor.component';
import { UserFlyerStatusClassDirective } from '../../shared/directives/user-flyer-status-color';
import { FlyerNotePipe } from '../../shared/pipes/flyer-note';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';
import { getClassForStatus } from '../../shared/utils/user-status-color';
import { FlyerSizeNamePipe } from '../../shared/pipes/flyer-size-name';

@Component({
  selector: 'app-collection-card',
  templateUrl: './collection-card.component.html',
  styleUrl: './collection-card.component.sass',
  host: {
    role: 'article',
    '[attr.aria-label]': 'flyer().film?.title ?? flyer().sortName',
    '[class.compact]': 'compact()',
  },
  imports: [
    FlyerNotePipe,
    FlyerScansComponent,
    FlyerSizeNamePipe,
    FlyerUsersPopoverComponent,
    ReleaseDatePipe,
    RouterLink,
    UserFlyerStatusButtonComponent,
    UserFlyerStatusClassDirective,
  ],
})
export class CollectionCardComponent {
  readonly flyer = input.required<CollectionFlyerDto>();
  readonly compact = input(false);
  readonly quick = input(false);
  readonly submission = input.required<FlyerStatusSubmission>();
  readonly landscape = FlyerOrientation.LANDSCAPE;
  readonly sizes = flyerSizeMap;
  readonly options = statusOptions;
  readonly statusClass = getClassForStatus;
}
