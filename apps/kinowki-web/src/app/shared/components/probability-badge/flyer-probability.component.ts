import { Component, computed, input } from '@angular/core';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { recentReleaseLimit } from '@kinowki/shared';
import { flyerProbability, type ProbabilitySource } from '../../utils/flyer-probability';

@Component({
  selector: 'app-flyer-probability',
  host: { '[class.inline-probability]': 'inline()' },
  template: `
    @if (result(); as result) {
      <span
        class="meter"
        [class.recent]="recent()"
        role="meter"
        tabindex="0"
        [attr.aria-label]="inline() ? result.name + ' · ' + recentLabel : recent() ? recentLabel : 'Ogółem'"
        [attr.aria-valuenow]="result.percent"
        aria-valuemin="0"
        aria-valuemax="100"
        [pTooltip]="details"
        tooltipEvent="both"
        tooltipPosition="top">
        {{ result.percent }}%
        @if (!inline()) {
          <span class="bar"><span [style.width.%]="result.percent"></span></span>
        }
      </span>
      <ng-template #details>
        <div class="detail">
          <strong>{{ result.name }}</strong>
          @if (result.total === 1) {
            <div>{{ result.count ? 'Jedyna premiera miała ulotkę.' : 'Jedyna premiera bez ulotki.' }}</div>
          } @else {
            <div>
              Ulotka przy {{ result.count }} z {{ result.total }} {{ recent() ? 'ostatnich' : 'minionych' }} premier.
            </div>
          }
        </div>
      </ng-template>
    } @else if (!inline()) {
      <span title="Brak minionych premier">—</span>
    }
  `,
  styleUrl: './flyer-probability.component.sass',
  imports: [TooltipModule],
})
export class FlyerProbabilityComponent {
  readonly source = input.required<ProbabilitySource>();
  readonly inline = input(false);

  readonly recentLabel = `Ostatnie ${recentReleaseLimit}`;
  readonly recent = computed(() => 'recent' in this.source());
  readonly result = computed(() => flyerProbability(this.source()));
}
