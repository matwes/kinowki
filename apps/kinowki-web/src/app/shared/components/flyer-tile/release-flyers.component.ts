import { formatDate } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';

import type { FilmReleaseDto, ReleaseWithFlyersDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { DistributorBadgeComponent, type ReleaseLayout } from '../distributor-badge';
import { FlyerTileComponent } from './flyer-tile.component';

@Component({
  selector: 'app-release-flyers',
  imports: [DistributorBadgeComponent, FlyerTileComponent],
  host: {
    '[style.--count]': 'visibleFlyers().length',
    '[attr.role]': "release().flyers.length ? null : 'group'",
    '[attr.aria-label]': "release().flyers.length ? null : upcoming() ? 'Na razie brak ulotki' : 'Brak ulotki'",
    '[class.flat]': "layout() === 'list'",
    '[class.filmography]': "layout() === 'filmography'",
    '[class.has-flyers]': 'release().flyers.length > 0',
    '[class.upcoming]': 'upcoming()',
    '[class.multiple]': 'release().flyers.length > 1',
  },
  template: `
    @let item = release();
    <app-distributor-badge [release]="item" [layout]="details()" [showProbability]="upcoming()" />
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
  readonly upcoming = computed(
    () => !this.release().flyers.length && this.release().date >= formatDate(new Date(), 'yyyy-MM-dd', 'pl')
  );
}
