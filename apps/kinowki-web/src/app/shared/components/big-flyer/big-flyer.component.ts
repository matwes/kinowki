import { Component, input, output } from '@angular/core';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { type FlyerDisplayDto, type SavedFlyerStatusDto, flyerKindMap } from '@kinowki/shared';
import { VisibleToDirective } from '../../directives/visible-to.directive';
import { FlyerKindIconPipe } from '../../pipes/flyer-kind-icon';
import { FlyerSizeNamePipe } from '../../pipes/flyer-size-name';
import { FlyerTypeNamePipe } from '../../pipes/flyer-type-name';
import { FlyerScansComponent } from '../flyer-scans/flyer-scans.component';
import { FlyerUsersPopoverComponent } from '../flyer-users-popover';
import { UserFlyerStatusButtonComponent } from '../user-flyer-status-button';

@Component({
  selector: 'app-big-flyer',
  templateUrl: './big-flyer.component.html',
  styleUrl: './big-flyer.component.sass',
  imports: [
    FlyerKindIconPipe,
    FlyerScansComponent,
    FlyerSizeNamePipe,
    FlyerTypeNamePipe,
    FlyerUsersPopoverComponent,
    TooltipModule,
    UserFlyerStatusButtonComponent,
    VisibleToDirective,
  ],
})
export class BigFlyerComponent {
  readonly flyer = input.required<FlyerDisplayDto>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly flyerKindMap = flyerKindMap;
}
