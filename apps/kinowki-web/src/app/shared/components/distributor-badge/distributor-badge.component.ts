import { Component, computed, input } from '@angular/core';
import type { DistributorSummaryDto } from '@kinowki/shared';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { ReleaseTypeIconPipe } from '../../pipes/release-type-icon';

@Component({
  selector: 'app-distributor-badge',
  templateUrl: './distributor-badge.component.html',
  styleUrl: './distributor-badge.component.sass',
  imports: [ReleaseTypeIconPipe, TooltipModule],
})
export class DistributorBadgeComponent {
  distributors = input.required<DistributorSummaryDto[]>();
  hasFlyers = input.required<boolean>();
  releaseDate = input.required<string>();
  releaseType = input.required<number>();
  releaseNote = input<string | null>();
  showReleaseDate = input(false);

  date = computed(() => {
    const releaseDate = this.releaseDate();
    return releaseDate.endsWith('-00') ? releaseDate.slice(0, -3) : releaseDate;
  });

  showFlyerProbability = computed(() => {
    const releaseDate = this.releaseDate();
    const hasFlyers = this.hasFlyers();

    if (hasFlyers) {
      return false;
    }

    const today = new Date().toISOString().slice(0, 10);
    return releaseDate > today;
  });

  flyerProbability = computed(() => {
    const distributors = this.distributors();
    if (!distributors.length) {
      return 0;
    }

    const sum = distributors.reduce((acc, d) => acc + (d.flyerProbability ?? Number.NaN), 0);
    const avg = sum / distributors.length;

    return Math.floor(avg);
  });

  name = computed(() => {
    const distributors = this.distributors();
    if (!distributors.length) {
      return '';
    }

    return distributors.map((distributor) => distributor.name).join(' • ');
  });

  probabilityLabel = computed(() => {
    const flyerProbability = this.flyerProbability();
    return Number.isFinite(flyerProbability) ? `${flyerProbability}%` : '?';
  });

  styleClass = computed(() => {
    if (this.showFlyerProbability()) {
      const flyerProbability = this.flyerProbability();
      if (flyerProbability < 30) {
        return 'low-probability';
      }
      if (flyerProbability < 70) {
        return 'medium-probability';
      }
      return 'high-probability';
    } else {
      return null;
    }
  });
}
