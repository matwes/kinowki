import { formatDate } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import type { FilmReleaseDto, ReleaseWithFlyersDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { DistributorBadgeComponent, type ReleaseLayout } from '../distributor-badge';
import { FlyerProbabilityComponent } from '../probability-badge';
import { FlyerTileComponent } from './flyer-tile.component';

@Component({
  selector: 'app-release-flyers',
  imports: [DistributorBadgeComponent, FlyerTileComponent, FlyerProbabilityComponent],
  host: {
    '[style.--count]': 'release().flyers.length',
    '[class.flat]': "details() === 'film'",
    '[class.filmography]': "details() === 'filmography'",
    '[class.multiple]': 'release().flyers.length > 1',
  },
  template: `
    @let item = release();
    <app-distributor-badge [release]="item" [layout]="details()" />
    @if (item.flyers.length) {
      <div class="tiles">
        @for (flyer of item.flyers; track flyer._id) {
          <div class="slot">
            <app-flyer-tile size="small" [flyer]="flyer" (statusChanged)="statusChanged.emit($event)" />
          </div>
        }
      </div>
    } @else {
      <div class="empty">
        @if (upcoming()) {
          <span>na razie brak ulotki</span>
          <app-flyer-probability [source]="{ recent: item.distributors }" />
        } @else {
          brak ulotki
        }
      </div>
    }
  `,
  styleUrl: './release-flyers.component.sass',
})
export class ReleaseFlyersComponent {
  readonly release = input.required<FilmReleaseDto | ReleaseWithFlyersDto>();
  readonly details = input.required<ReleaseLayout>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly upcoming = computed(() => this.release().date >= formatDate(new Date(), 'yyyy-MM-dd', 'pl'));
}
