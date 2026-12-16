import { Component, computed, input, output } from '@angular/core';

import type { FilmReleaseDto, MediumFlyerDto, ReleaseWithFlyersDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { DistributorBadgeComponent } from '../distributor-badge';
import { FlyerTileComponent } from './flyer-tile.component';

@Component({
  selector: 'app-release-flyers',
  imports: [DistributorBadgeComponent, FlyerTileComponent],
  host: {
    '[style.--count]': 'items().length',
    '[class.small]': '!film()',
    '[class.with-details]': 'showDetails()',
    '[class.multiple]': 'items().length > 1',
  },
  template: `
    @if (showDetails()) {
      <app-distributor-badge [release]="release()" [stacked]="true" />
    }
    @if (items().length) {
      <div class="tiles">
        @for (flyer of items(); track flyer._id) {
          <div class="slot">
            <app-flyer-tile
              [size]="film() ? 'medium' : 'small'"
              [flyer]="flyer"
              (statusChanged)="statusChanged.emit($event)" />
          </div>
        }
      </div>
    }
  `,
  styleUrl: './release-flyers.component.sass',
})
export class ReleaseFlyersComponent {
  readonly release = input.required<FilmReleaseDto | ReleaseWithFlyersDto>();
  readonly showDetails = input(false);
  readonly film = input<MediumFlyerDto['film']>();
  readonly statusChanged = output<SavedFlyerStatusDto>();

  readonly items = computed(() => {
    const { flyers, date } = this.release();
    const film = this.film();
    return film ? flyers.map((flyer): MediumFlyerDto => ({ ...flyer, film, sortDate: date })) : flyers;
  });
}
