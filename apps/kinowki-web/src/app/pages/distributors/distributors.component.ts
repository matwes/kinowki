import { I18nPluralPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { TableModule } from '@openng/optimus-ui/table';
import { tap } from 'rxjs';

import {
  type DistributorActivityCounts,
  type DistributorDto,
  type DistributorQueryDto,
  recentReleaseLimit,
  type ReleaseQueryDto,
} from '@kinowki/shared';
import { releaseLabels } from '../../shared/utils/catalog-labels';
import { DistributorApiService } from '../../core/api';
import { DistributorLogoComponent } from '../../shared/components/distributor-logo.component';
import { FlyerProbabilityComponent } from '../../shared/components/probability-badge';
import {
  ActivityFilterComponent,
  trackById,
  ListErrorComponent,
  listRoute,
  pagedList,
  ScrollHeaderDirective,
} from '../../shared/list';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { FilmDialogService } from '../films/film-dialog';
import { DistributorReleasesComponent } from './distributor-releases.component';
import { openDistributorDialog } from './distributor-dialog.component';
import { readDistributorQuery, writeDistributorQuery } from './distributor-query';

@Component({
  selector: 'app-distributors',
  templateUrl: './distributors.component.html',
  styleUrl: './distributors.component.sass',
  imports: [
    ScrollHeaderDirective,
    ActivityFilterComponent,
    ButtonModule,
    ConfirmDialogModule,
    I18nPluralPipe,
    InputTextModule,
    DistributorLogoComponent,
    DistributorReleasesComponent,
    FlyerProbabilityComponent,
    ListErrorComponent,
    VisibleToDirective,
    TableModule,
  ],
  providers: [ConfirmationService, DialogService, CatalogDeleteService, FilmDialogService],
})
export class DistributorsComponent {
  private readonly distributors = inject(DistributorApiService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly filmDialog = inject(FilmDialogService);
  private readonly dialogs = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackById = trackById;
  readonly releaseCountLabels = releaseLabels;
  readonly recentReleaseLimit = recentReleaseLimit;
  readonly route = listRoute(readDistributorQuery, writeDistributorQuery);
  readonly selection = computed(() => {
    const id = this.route.query().distributor;
    return id ? { _id: id } : null;
  });

  // Each panel paginates independently.
  readonly distributorQuery = computed<DistributorQueryDto>(
    () => {
      const { first, rows, name, activity } = this.route.query();
      return { first, rows, name, activity: activity === 'all' ? undefined : activity };
    },
    { equal: (a, b) => a.first === b.first && a.name === b.name && a.activity === b.activity }
  );
  readonly counts = signal<DistributorActivityCounts | undefined>(undefined);
  readonly distributorPage = pagedList(
    this.distributorQuery,
    (query) => this.distributors.getPage(query).pipe(tap(({ counts }) => this.counts.set(counts))),
    this.route.page
  );
  readonly selectedDistributor = computed(() => {
    const id = this.selection()?._id;
    return this.distributorPage.state().data.find((item) => item._id === id);
  });

  readonly releaseQuery = computed<ReleaseQueryDto>(
    () => {
      const { releaseFirst, distributor, year, withFlyers } = this.route.query();
      return { first: releaseFirst, rows: 10, distributor, year, withFlyers };
    },
    {
      equal: (a, b) =>
        a.first === b.first && a.distributor === b.distributor && a.year === b.year && a.withFlyers === b.withFlyers,
    }
  );

  constructor() {
    this.distributors.created$.pipe(takeUntilDestroyed()).subscribe(this.distributorPage.reload);
  }

  select(distributor: DistributorDto | null) {
    this.route.change({ distributor: distributor?._id, year: undefined, releaseFirst: 0 });
  }

  openDistributorDialog(item?: DistributorDto) {
    openDistributorDialog(this.dialogs, item)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (item) this.distributorsChanged();
      });
  }

  private distributorsChanged() {
    this.filmDialog.invalidateDistributors();
    this.distributorPage.reload();
  }

  deleteDistributor(item: DistributorDto) {
    this.deletion.confirm({
      header: 'Usuń dystrybutora',
      message: `Czy usunąć dystrybutora „${item.name}”?`,
      success: `Usunięto dystrybutora „${item.name}”`,
      request: this.distributors.delete(item),
      onDeleted: () => {
        if (this.route.query().distributor === item._id) this.select(null);
        this.distributorsChanged();
      },
    });
  }
}
