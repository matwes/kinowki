import { formatDate } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { TableModule } from '@openng/optimus-ui/table';
import { of } from 'rxjs';

import { type ReleaseQueryDto, releaseTypeMap } from '@kinowki/shared';
import { ReleaseApiService } from '../../core/api';
import { FilmSummaryComponent } from '../../shared/components/film-summary/film-summary.component';
import { ReleaseFlyersComponent } from '../../shared/components/flyer-tile/release-flyers.component';
import { ListErrorComponent, pagedList, trackById } from '../../shared/list';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';
import { updateRelease } from '../../shared/utils/flyer-updates';

@Component({
  selector: 'app-distributor-releases',
  templateUrl: './distributor-releases.component.html',
  styleUrl: './distributor-releases.component.sass',
  host: { style: 'display: contents' },
  imports: [FilmSummaryComponent, ReleaseFlyersComponent, ListErrorComponent, ReleaseDatePipe, TableModule],
})
export class DistributorReleasesComponent {
  private readonly releases = inject(ReleaseApiService);
  readonly query = input.required<ReleaseQueryDto>();
  readonly changePage = output<{ first: number; replaceUrl?: boolean }>();
  readonly trackById = trackById;
  readonly releaseTypes = releaseTypeMap;
  readonly today = formatDate(new Date(), 'yyyy-MM-dd', 'pl');
  readonly page = pagedList(
    this.query,
    (query) => (query.distributor ? this.releases.getPage(query) : of({ data: [], totalRecords: 0 })),
    (first, replaceUrl) => this.changePage.emit({ first, replaceUrl }),
    updateRelease
  );
}
