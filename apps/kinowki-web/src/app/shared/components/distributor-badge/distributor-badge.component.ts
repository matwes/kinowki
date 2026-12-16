import { formatDate } from '@angular/common';
import { Component, computed, input } from '@angular/core';

import { type FilmReleaseDto, releaseTypeMap } from '@kinowki/shared';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { ReleaseTypeIconPipe } from '../../pipes/release-type-icon';
import { FlyerProbabilityComponent } from '../probability-badge';

@Component({
  selector: 'app-distributor-badge',
  templateUrl: './distributor-badge.component.html',
  styleUrl: './distributor-badge.component.sass',
  imports: [ReleaseDatePipe, ReleaseTypeIconPipe, FlyerProbabilityComponent],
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
  readonly showProbability = computed(() => {
    const { flyers, date } = this.release();
    return !flyers.length && date >= formatDate(new Date(), 'yyyy-MM-dd', 'pl');
  });
}
