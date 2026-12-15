import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  type CollectionFlyerDto,
  type ExchangeFlyerDto,
  FlyerOrientation,
  type SavedFlyerStatusDto,
} from '@kinowki/shared';

import { UserFlyerStatusClassDirective } from '../../directives/user-flyer-status-color';
import { VisibleToDirective } from '../../directives/visible-to.directive';
import { FlyerNotePipe } from '../../pipes/flyer-note';
import { FlyerSizeNamePipe } from '../../pipes/flyer-size-name';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { FlyerScansComponent } from '../flyer-scans/flyer-scans.component';
import { FlyerUsersPopoverComponent } from '../flyer-users-popover';
import { type FlyerStatusSubmission, UserFlyerStatusButtonComponent } from '../user-flyer-status-button';
import { FlyerCommentComponent } from './flyer-comment.component';

@Component({
  selector: 'app-flyer-tile',
  templateUrl: './flyer-tile.component.html',
  styleUrl: './flyer-tile.component.sass',
  host: {
    role: 'article',
    '[attr.aria-label]': 'title()',
    '[class.compact]': 'compact()',
  },
  imports: [
    FlyerCommentComponent,
    FlyerNotePipe,
    FlyerScansComponent,
    FlyerSizeNamePipe,
    FlyerUsersPopoverComponent,
    ReleaseDatePipe,
    RouterLink,
    UserFlyerStatusButtonComponent,
    UserFlyerStatusClassDirective,
    VisibleToDirective,
  ],
})
export class FlyerTileComponent {
  readonly flyer = input.required<CollectionFlyerDto | ExchangeFlyerDto>();
  readonly compact = input.required<boolean>();
  readonly submission = input<FlyerStatusSubmission>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly landscape = FlyerOrientation.LANDSCAPE;

  readonly films = computed(() => {
    const item = this.flyer();
    return 'releases' in item ? item.releases.map((release) => release.film) : [item.film];
  });
  readonly fallback = computed(() => ('releases' in this.flyer() ? 'Brak filmu' : this.flyer().sortName));
  readonly title = computed(() => {
    const titles = this.films().map((film) => film?.title ?? this.fallback());
    return titles.join(' • ') || this.fallback();
  });
  readonly date = computed(() => {
    const item = this.flyer();
    return 'releases' in item ? (item.releases[0]?.date ?? item.sortDate) : item.sortDate;
  });
}
