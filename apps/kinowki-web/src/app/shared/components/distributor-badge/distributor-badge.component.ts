import { Component, computed, input } from '@angular/core';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { type FilmReleaseDto, releaseTypeMap } from '@kinowki/shared';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { ReleaseTypeIconPipe } from '../../pipes/release-type-icon';
import { flyerProbability } from '../../utils/flyer-probability';

@Component({
  selector: 'app-distributor-badge',
  templateUrl: './distributor-badge.component.html',
  styleUrl: './distributor-badge.component.sass',
  imports: [ReleaseDatePipe, ReleaseTypeIconPipe, TooltipModule],
})
export class DistributorBadgeComponent {
  readonly release =
    input.required<Pick<FilmReleaseDto, 'date' | 'releaseType' | 'distributors' | 'note' | 'flyers'>>();
  readonly stacked = input(false);
  readonly releaseTypes = releaseTypeMap;

  readonly name = computed(() =>
    this.release()
      .distributors.map((distributor) => distributor.name)
      .join(' • ')
  );
  readonly probability = computed(() => {
    const { flyers, date, distributors } = this.release();
    return !flyers.length && date > new Date().toISOString().slice(0, 10) ? flyerProbability(distributors) : null;
  });
}
