import { formatDate } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { TableModule } from '@openng/optimus-ui/table';
import { of } from 'rxjs';

import type { DistributorLinkDto, ReleaseQueryDto } from '@kinowki/shared';
import { ReleaseApiService } from '../../core/api';
import { DistributorLogoComponent } from '../../shared/components/distributor-logo.component';
import { FilmSummaryComponent } from '../../shared/components/film-summary/film-summary.component';
import { ReleaseFlyersComponent } from '../../shared/components/flyer-tile/release-flyers.component';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { ListErrorComponent, pagedList, trackById } from '../../shared/list';
import { updateRelease } from '../../shared/utils/flyer-updates';
import { FlyerDialogService } from '../flyers/flyer-dialog';
import { EditFilmComponent } from '../films/film-dialog';

@Component({
  providers: [FlyerDialogService],
  selector: 'app-distributor-releases',
  templateUrl: './distributor-releases.component.html',
  styleUrl: './distributor-releases.component.sass',
  imports: [
    EditFilmComponent,
    VisibleToDirective,
    DistributorLogoComponent,
    FilmSummaryComponent,
    ReleaseFlyersComponent,
    ListErrorComponent,
    TableModule,
  ],
})
export class DistributorReleasesComponent {
  private readonly releases = inject(ReleaseApiService);

  readonly query = input.required<ReleaseQueryDto>();
  readonly selected = input<DistributorLinkDto>();

  readonly catalogChanged = output<void>();
  readonly back = output<void>();
  readonly changePage = output<{ first: number; replaceUrl?: boolean }>();

  readonly trackById = trackById;
  readonly today = formatDate(new Date(), 'yyyy-MM-dd', 'pl');
  readonly page = pagedList(
    this.query,
    (query) => (query.distributor ? this.releases.getPage(query) : of({ data: [], totalRecords: 0 })),
    (first, replaceUrl) => this.changePage.emit({ first, replaceUrl }),
    updateRelease
  );
  readonly distributor = computed(() => {
    const id = this.query().distributor;
    return this.selected() ?? this.page.state().data[0]?.distributors.find((item) => item._id === id);
  });

  constructor() {
    inject(FlyerDialogService).onSaved(() => this.refresh());
  }

  refresh() {
    this.page.reload();
    this.catalogChanged.emit();
  }
}
