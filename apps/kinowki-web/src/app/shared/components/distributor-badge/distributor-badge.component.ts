import { Component, computed, input } from '@angular/core';

import { type FilmReleaseDto, releaseTypeMap } from '@kinowki/shared';
import { ReleaseDatePipe } from '../../pipes/release-date';

@Component({
  selector: 'app-distributor-badge',
  templateUrl: './distributor-badge.component.html',
  styleUrl: './distributor-badge.component.sass',
  imports: [ReleaseDatePipe],
})
export class DistributorBadgeComponent {
  readonly release = input.required<Pick<FilmReleaseDto, 'date' | 'releaseType' | 'distributors' | 'note'>>();
  readonly filmography = input(false);
  readonly releaseTypes = releaseTypeMap;

  readonly name = computed(() =>
    this.release()
      .distributors.map((distributor) => distributor.name)
      .join(' • ')
  );
  readonly note = computed(() => {
    const { releaseType, note } = this.release();
    const type = this.filmography() && releaseType !== 1 ? releaseTypeMap[releaseType] : null;
    return [type, note].filter(Boolean).join(' · ');
  });
}
