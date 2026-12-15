import { Component, computed, input, output } from '@angular/core';

import type { MediumFlyerDto, ReleaseWithFlyersDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { FlyerTileComponent } from './flyer-tile.component';

@Component({
  selector: 'app-release-flyers',
  imports: [FlyerTileComponent],
  host: {
    '[style.--count]': 'items().length',
    '[class.small]': '!film()',
  },
  template: `
    @for (flyer of items(); track flyer._id) {
      <div class="slot">
        <app-flyer-tile
          [size]="film() ? 'medium' : 'small'"
          [flyer]="flyer"
          (statusChanged)="statusChanged.emit($event)" />
      </div>
    }
  `,
  styleUrl: './release-flyers.component.sass',
})
export class ReleaseFlyersComponent {
  readonly release = input.required<Pick<ReleaseWithFlyersDto, 'flyers' | 'date'>>();
  readonly film = input<MediumFlyerDto['film']>();
  readonly statusChanged = output<SavedFlyerStatusDto>();

  readonly items = computed(() => {
    const { flyers, date } = this.release();
    const film = this.film();
    return film ? flyers.map((flyer): MediumFlyerDto => ({ ...flyer, film, sortDate: date })) : flyers;
  });
}
