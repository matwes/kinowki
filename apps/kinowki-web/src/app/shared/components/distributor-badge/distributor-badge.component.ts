import { Component, computed, input } from '@angular/core';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { type DistributorSummaryDto, releaseTypeMap } from '@kinowki/shared';
import { ReleaseTypeIconPipe } from '../../pipes/release-type-icon';
import { flyerProbability } from '../../utils/flyer-probability';

@Component({
  selector: 'app-distributor-badge',
  templateUrl: './distributor-badge.component.html',
  styleUrl: './distributor-badge.component.sass',
  imports: [ReleaseTypeIconPipe, TooltipModule],
})
export class DistributorBadgeComponent {
  readonly distributors = input.required<DistributorSummaryDto[]>();
  readonly hasFlyers = input.required<boolean>();
  readonly releaseDate = input.required<string>();
  readonly releaseType = input.required<number>();
  readonly releaseNote = input<string | null>();
  readonly showTypeIcon = input(true);
  readonly releaseTypes = releaseTypeMap;
  readonly showReleaseDate = input(false);

  readonly date = computed(() => this.releaseDate().replace(/-00$/, ''));
  readonly name = computed(() =>
    this.distributors()
      .map((distributor) => distributor.name)
      .join(' • ')
  );
  readonly probability = computed(() =>
    !this.hasFlyers() && this.releaseDate() > new Date().toISOString().slice(0, 10)
      ? flyerProbability(this.distributors())
      : null
  );
}
