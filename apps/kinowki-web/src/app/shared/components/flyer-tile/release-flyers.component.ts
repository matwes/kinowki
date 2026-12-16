import { formatDate } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import type { FilmReleaseDto, ReleaseWithFlyersDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { DistributorBadgeComponent } from '../distributor-badge';
import { FlyerProbabilityComponent, ProbabilityBadgeComponent } from '../probability-badge';
import { FlyerTileComponent } from './flyer-tile.component';

@Component({
  selector: 'app-release-flyers',
  imports: [DistributorBadgeComponent, FlyerTileComponent, FlyerProbabilityComponent, ProbabilityBadgeComponent],
  host: {
    '[style.--count]': 'release().flyers.length',
    '[class.film]': "details() === 'film'",
    '[class.filmography]': "details() === 'filmography'",
    '[class.multiple]': 'release().flyers.length > 1',
  },
  template: `
    @let item = release();
    @if (details() !== 'none') {
      <app-distributor-badge [release]="item" [filmography]="details() === 'filmography'">
        @if (details() === 'film' && !item.flyers.length && upcoming()) {
          <app-flyer-probability [source]="{ recent: item.distributors }" />
        }
      </app-distributor-badge>
    }
    @if (item.flyers.length) {
      <div class="tiles">
        @for (flyer of item.flyers; track flyer._id) {
          <div class="slot">
            <app-flyer-tile size="small" [flyer]="flyer" (statusChanged)="statusChanged.emit($event)" />
          </div>
        }
      </div>
    } @else if (details() === 'filmography') {
      <div class="empty">
        @if (upcoming()) {
          <app-probability-badge [distributors]="item.distributors" />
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
  readonly details = input<'none' | 'film' | 'filmography'>('none');
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly upcoming = computed(() => this.release().date >= formatDate(new Date(), 'yyyy-MM-dd', 'pl'));
}
