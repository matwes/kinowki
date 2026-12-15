import { Component, inject, input, viewChild } from '@angular/core';
import { Popover } from '@openng/optimus-ui/popover';

import type { FlyerDisplayDto } from '@kinowki/shared';

import { UserDirectoryService } from '../../../core/user-directory.service';
import { ListErrorComponent } from '../../list/list-error.component';

@Component({
  selector: 'app-flyer-users-popover',
  imports: [Popover, ListErrorComponent],
  templateUrl: './flyer-users-popover.component.html',
  styleUrl: './flyer-users-popover.component.sass',
})
export class FlyerUsersPopoverComponent {
  private readonly popover = viewChild.required(Popover);
  readonly flyer = input.required<FlyerDisplayDto>();
  readonly directory = inject(UserDirectoryService);

  toggle(event: Event) {
    this.directory.loadNames();
    this.popover().toggle(event);
  }
}
