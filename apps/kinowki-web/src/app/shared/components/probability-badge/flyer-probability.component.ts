import { Component, computed, input } from '@angular/core';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { recentReleaseLimit } from '@kinowki/shared';
import { flyerProbability, type ProbabilitySource } from '../../utils/flyer-probability';

@Component({
  selector: 'app-flyer-probability',
  template: `
    @if (result(); as result) {
      <span
        class="meter"
        [class.recent]="recent()"
        role="meter"
        tabindex="0"
        [attr.aria-label]="recent() ? recentLabel : 'Ogółem'"
        [attr.aria-valuenow]="result.percent"
        aria-valuemin="0"
        aria-valuemax="100"
        [pTooltip]="details"
        tooltipEvent="both"
        tooltipPosition="top">
        {{ result.percent }}%
        <span class="bar"><span [style.width.%]="result.percent"></span></span>
      </span>
      <ng-template #details>
        @let multiple = result.details.length > 1;
        @if (multiple) {
          <div class="detail">Średnia z dostępnych danych · {{ result.percent }}%</div>
        }
        @for (item of result.details; track $index) {
          <div class="detail">
            <strong>{{ item.name }}</strong>
            @if (item.percent !== null) {
              @if (multiple) {
                · {{ item.percent }}%
              }
              @if (item.total === 1) {
                <div>{{ item.count ? 'Jedyna premiera miała ulotkę.' : 'Jedyna premiera bez ulotki.' }}</div>
              } @else {
                <div>
                  Ulotka przy {{ item.count }} z {{ item.total }} {{ recent() ? 'ostatnich' : 'minionych' }} premier.
                </div>
              }
            } @else {
              <div>Brak danych</div>
            }
          </div>
        }
      </ng-template>
    } @else if (showEmpty()) {
      <span title="Brak minionych premier">—</span>
    }
  `,
  styleUrl: './flyer-probability.component.sass',
  imports: [TooltipModule],
})
export class FlyerProbabilityComponent {
  readonly source = input.required<ProbabilitySource>();
  readonly showEmpty = input(false);

  readonly recentLabel = `Ostatnie ${recentReleaseLimit}`;
  readonly recent = computed(() => 'recent' in this.source());
  readonly result = computed(() => flyerProbability(this.source()));
}
