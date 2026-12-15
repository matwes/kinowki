import { Component, input, output } from '@angular/core';

import type { FlyerDisplayDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { UserFlyerStatusClassDirective } from '../../directives/user-flyer-status-color';
import { VisibleToDirective } from '../../directives/visible-to.directive';
import { FlyerNotePipe } from '../../pipes/flyer-note';
import { FlyerScansComponent } from '../flyer-scans/flyer-scans.component';
import { UserFlyerStatusButtonComponent } from '../user-flyer-status-button';
import { UserFlyerUserStatusesButtonComponent } from '../user-flyer-user-statuses-button';

@Component({
  selector: 'app-flyer',
  template: `
    @let item = flyer();
    <div class="badge" [appUserFlyerStatusClass]="item.userFlyer">
      <app-flyer-scans [images]="item.images" [compact]="true" />
      <div class="flex flex-column gap-2">
        <app-user-flyer-status-button
          *appVisibleTo="'member'"
          [flyer]="item"
          [small]="true"
          (statusChanged)="statusChanged.emit($event)" />
        <app-user-flyer-user-statuses-button [flyer]="item" />
      </div>
    </div>
    <div class="note">{{ item | flyerNote }}</div>
  `,
  styleUrl: './flyer.component.sass',
  imports: [
    FlyerNotePipe,
    FlyerScansComponent,
    UserFlyerStatusButtonComponent,
    UserFlyerStatusClassDirective,
    UserFlyerUserStatusesButtonComponent,
    VisibleToDirective,
  ],
})
export class FlyerComponent {
  readonly flyer = input.required<FlyerDisplayDto>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
}
