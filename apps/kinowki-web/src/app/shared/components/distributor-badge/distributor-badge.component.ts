import { formatDate } from '@angular/common';
import { Component, computed, input } from '@angular/core';

import { type FilmReleaseDto, releaseTypeMap } from '@kinowki/shared';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { DistributorLinksComponent } from '../distributor-links.component';

export type ReleaseLayout = 'film' | 'calendar' | { distributorId: string };

export function isUpcomingWithoutFlyers(release: Pick<FilmReleaseDto, 'date' | 'flyers'>) {
  return !release.flyers.length && release.date >= formatDate(new Date(), 'yyyy-MM-dd', 'pl');
}

@Component({
  selector: 'app-distributor-badge',
  templateUrl: './distributor-badge.component.html',
  styleUrl: './distributor-badge.component.sass',
  imports: [DistributorLinksComponent, ReleaseDatePipe],
})
export class DistributorBadgeComponent {
  readonly release =
    input.required<Pick<FilmReleaseDto, 'date' | 'releaseType' | 'distributors' | 'note' | 'flyers'>>();
  readonly layout = input.required<ReleaseLayout>();
  readonly showProbability = computed(() => isUpcomingWithoutFlyers(this.release()));
  readonly releaseTypes = releaseTypeMap;

  readonly coDistributors = computed(() => {
    const layout = this.layout();
    if (typeof layout === 'string') return null;
    return this.release().distributors.filter((item) => item._id !== layout.distributorId);
  });

  readonly note = computed(() => {
    const { releaseType, note } = this.release();
    const type = releaseType !== 1 ? releaseTypeMap[releaseType] : null;
    return [type, note].filter(Boolean).join(' · ');
  });
}
