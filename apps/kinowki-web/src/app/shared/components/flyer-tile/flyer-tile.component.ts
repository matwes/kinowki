import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  type CollectionFlyerDto,
  type ExchangeFlyerDto,
  type MediumFlyerDto,
  type SmallFlyerDto,
  type SavedFlyerStatusDto,
} from '@kinowki/shared';

import { VisibleToDirective } from '../../directives/visible-to.directive';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { FlyerScansComponent } from '../flyer-scans/flyer-scans.component';
import { FlyerUsersPopoverComponent } from '../flyer-users-popover';
import { type FlyerStatusSubmission, UserFlyerStatusButtonComponent } from '../user-flyer-status-button';
import { FlyerPassportComponent } from '../flyer-passport';

export type TileSize = 'small' | 'medium';

@Component({
  selector: 'app-flyer-tile',
  templateUrl: './flyer-tile.component.html',
  styleUrl: './flyer-tile.component.sass',
  host: {
    role: 'article',
    '[attr.aria-label]': 'title()',
    '[class.small]': "size() === 'small'",
  },
  imports: [
    FlyerPassportComponent,
    FlyerScansComponent,
    FlyerUsersPopoverComponent,
    ReleaseDatePipe,
    RouterLink,
    UserFlyerStatusButtonComponent,
    VisibleToDirective,
  ],
})
export class FlyerTileComponent {
  readonly flyer = input.required<SmallFlyerDto | MediumFlyerDto | CollectionFlyerDto | ExchangeFlyerDto>();
  readonly size = input.required<TileSize>();
  readonly submission = input<FlyerStatusSubmission>();
  readonly statusChanged = output<SavedFlyerStatusDto>();

  readonly films = computed(() => {
    const item = this.flyer();
    if ('film' in item) return [item.film];
    return 'releases' in item ? item.releases.map((release) => release.film) : [];
  });
  readonly fallback = computed(() => {
    const item = this.flyer();
    return 'sortName' in item ? item.sortName : 'Brak filmu';
  });
  readonly title = computed(() => {
    if (this.size() === 'small') return 'Ulotka';
    const titles = this.films().map((film) => film?.title ?? this.fallback());
    return titles.join(' • ') || this.fallback();
  });
  readonly date = computed(() => {
    const item = this.flyer();
    if (this.size() === 'small' || !('sortDate' in item)) return null;
    return 'releases' in item ? (item.releases[0]?.date ?? item.sortDate) : item.sortDate;
  });
}
