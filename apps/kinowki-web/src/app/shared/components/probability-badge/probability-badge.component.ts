import { Component, computed, input } from '@angular/core';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import type { DistributorSummaryDto } from '@kinowki/shared';
import { flyerProbability } from '../../utils/flyer-probability';

@Component({
  selector: 'app-probability-badge',
  template: `
    <div class="badge">
      <span>na razie brak ulotki</span>
      <span
        class="badge-probability"
        [class]="probability().style"
        pTooltip="Ostatnie 10 premier dystrybutora z ulotkami">
        {{ probability().label }}
      </span>
    </div>
  `,
  styleUrl: './probability-badge.component.sass',
  imports: [TooltipModule],
})
export class ProbabilityBadgeComponent {
  readonly distributors = input.required<DistributorSummaryDto[]>();
  readonly probability = computed(() => flyerProbability(this.distributors()));
}
