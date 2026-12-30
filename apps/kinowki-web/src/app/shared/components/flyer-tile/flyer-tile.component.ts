import { Component, computed, input, output } from '@angular/core';

import {
  summarizeFlyerReleases,
  type CollectionFlyerDto,
  type ExchangeFlyerDto,
  type MediumFlyerDto,
  type SmallFlyerDto,
  type SavedFlyerStatusDto,
} from '@kinowki/shared';

import { VisibleToDirective } from '../../directives/visible-to.directive';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { collectionOwnerCount } from '../../utils/flyer-collection';
import { FlyerPassportComponent } from '../flyer-passport';
import { FlyerScansComponent } from '../flyer-scans/flyer-scans.component';
import { FlyerUsersPopoverComponent } from '../flyer-users-popover';
import { type FlyerStatusSubmission, UserFlyerStatusButtonComponent } from '../user-flyer-status-button';
import { FlyerTitleComponent } from './flyer-title.component';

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
    FlyerTitleComponent,
    FlyerUsersPopoverComponent,
    ReleaseDatePipe,
    UserFlyerStatusButtonComponent,
    VisibleToDirective,
  ],
})
export class FlyerTileComponent {
  readonly flyer = input.required<SmallFlyerDto | MediumFlyerDto | CollectionFlyerDto | ExchangeFlyerDto>();
  readonly size = input.required<TileSize>();
  readonly submission = input<FlyerStatusSubmission>();
  readonly statusChanged = output<SavedFlyerStatusDto>();

  readonly ownerCount = computed(() => collectionOwnerCount(this.flyer()));
  readonly summary = computed(() => {
    const item = this.flyer();
    if ('film' in item) {
      return {
        film: item.film,
        filmCount: item.filmCount,
        date: item.sortDate,
        fallback: 'sortName' in item ? item.sortName : undefined,
      };
    }
    if ('releases' in item) {
      const { primary, filmCount } = summarizeFlyerReleases(item.releases);
      return { film: primary?.film ?? null, filmCount, date: primary?.date ?? item.sortDate };
    }
    return { film: null, filmCount: 0, date: null };
  });
  readonly title = computed(() =>
    this.size() === 'small' ? 'Ulotka' : (this.summary().film?.title ?? this.summary().fallback ?? 'Brak filmu')
  );
}
