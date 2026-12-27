import { formatDate } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';

import type { FilmReleaseDto, ReleaseWithFlyersDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { DistributorBadgeComponent, type ReleaseLayout } from '../distributor-badge';
import { FlyerProbabilityComponent } from '../probability-badge';
import { FlyerTileComponent } from './flyer-tile.component';

@Component({
  selector: 'app-release-flyers',
  imports: [DistributorBadgeComponent, FlyerTileComponent, FlyerProbabilityComponent],
  host: {
    '[style.--count]': 'visibleFlyers().length',
    '[class.flat]': "layout() === 'list'",
    '[class.filmography]': "layout() === 'filmography'",
    '[class.multiple]': 'release().flyers.length > 1',
  },
  template: `
    @let item = release();
    <app-distributor-badge [release]="item" [layout]="details()" />
    @if (item.flyers.length) {
      <div class="tiles">
        @for (flyer of visibleFlyers(); track flyer._id) {
          <div class="slot">
            <app-flyer-tile size="small" [flyer]="flyer" (statusChanged)="statusChanged.emit($event)" />
          </div>
        }
        @if (remaining() > 0) {
          <button type="button" class="more" [attr.aria-expanded]="expanded()" (click)="expanded.set(!expanded())">
            {{ expanded() ? 'Zwiń ulotki' : 'Pokaż pozostałe (' + remaining() + ')' }}
            <i aria-hidden="true" [class]="expanded() ? 'pi pi-angle-up' : 'pi pi-angle-down'"></i>
          </button>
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
  readonly layout = input<'list' | 'group' | 'filmography'>('group');
  readonly previewLimit = input<number>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly expanded = signal(false);
  readonly remaining = computed(() => Math.max(0, this.release().flyers.length - (this.previewLimit() ?? Infinity)));
  readonly visibleFlyers = computed(() => {
    const flyers = this.release().flyers;
    return !this.expanded() && this.remaining() ? flyers.slice(0, this.previewLimit()) : flyers;
  });
  readonly upcoming = computed(() => this.release().date >= formatDate(new Date(), 'yyyy-MM-dd', 'pl'));
}
