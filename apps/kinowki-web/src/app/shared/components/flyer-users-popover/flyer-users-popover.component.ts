import { Component, inject, input, viewChild } from '@angular/core';
import { Popover } from '@openng/optimus-ui/popover';

import type { PublicFlyerStatusesDto } from '@kinowki/shared';

import { UserDirectoryService } from '../../../core/user-directory.service';
import { ListErrorComponent } from '../../list/list-error.component';
import { flyerPopover } from '../flyer-popover';

const sections = [
  { title: 'Mają w kolekcji', key: 'have', empty: 'Nikt nie ma tylko w kolekcji' },
  { title: 'Mają na wymianę', key: 'trade', empty: 'Nikt nie ma na wymianę' },
  { title: 'Poszukują', key: 'want', empty: 'Nikt nie poszukuje' },
] as const;

@Component({
  selector: 'app-flyer-users-popover',
  imports: [Popover, ListErrorComponent],
  templateUrl: './flyer-users-popover.component.html',
  styleUrl: './flyer-users-popover.component.sass',
})
export class FlyerUsersPopoverComponent {
  private readonly panel = viewChild(Popover);
  readonly popover = flyerPopover(this.panel);
  readonly flyer = input.required<PublicFlyerStatusesDto>();
  readonly directory = inject(UserDirectoryService);
  readonly sections = sections;

  toggle(event: Event) {
    if (!this.popover.visible()) this.directory.loadNames();
    this.popover.toggle(event);
  }
}
