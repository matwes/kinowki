import { Component, input } from '@angular/core';

import type { DistributorSummaryDto } from '@kinowki/shared';
import { FlyerProbabilityComponent } from './flyer-probability.component';

@Component({
  selector: 'app-probability-badge',
  template: `
    <span>na razie brak ulotki</span>
    <app-flyer-probability [source]="{ recent: distributors() }" />
  `,
  styleUrl: './probability-badge.component.sass',
  imports: [FlyerProbabilityComponent],
})
export class ProbabilityBadgeComponent {
  readonly distributors = input.required<readonly DistributorSummaryDto[]>();
}
