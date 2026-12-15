import { formatDate } from '@angular/common';
import { Component, DestroyRef, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { TableModule } from '@openng/optimus-ui/table';
import { of, Subject } from 'rxjs';

import type {
  DistributorDto,
  NamedQueryDto,
  ReleaseQueryDto,
  ReleaseWithFlyersDto,
  SavedFlyerStatusDto,
} from '@kinowki/shared';
import { DistributorApiService, ReleaseApiService } from '../../core/api';
import { ListErrorComponent, listRoute, pagedList } from '../../shared/list';
import { FlyerComponent } from '../../shared/components/flyer';
import { ImdbPipe } from '../../shared/pipes/imdb';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';
import { ReleaseTypeIconPipe } from '../../shared/pipes/release-type-icon';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { withFlyerUpdates, updateRelease } from '../../shared/utils/flyer-updates';
import { DistributorDialogService } from './distributor-dialog.service';
import { readDistributorQuery, writeDistributorQuery } from './distributor-query';

@Component({
  selector: 'app-distributors',
  templateUrl: './distributors.component.html',
  styleUrl: './distributors.component.sass',
  imports: [
    ButtonModule,
    ConfirmDialogModule,
    FlyerComponent,
    FormsModule,
    ImdbPipe,
    InputTextModule,
    ListErrorComponent,
    ReleaseDatePipe,
    ReleaseTypeIconPipe,
    RouterLink,
    VisibleToDirective,
    TableModule,
  ],
  providers: [ConfirmationService, DialogService, CatalogDeleteService, DistributorDialogService],
})
export class DistributorsComponent {
  private readonly distributors = inject(DistributorApiService);
  private readonly releases = inject(ReleaseApiService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly dialog = inject(DistributorDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly today = formatDate(new Date(), 'yyyy-MM-dd', 'pl');
  readonly currentYear = new Date().getFullYear();
  readonly saved = new Subject<SavedFlyerStatusDto>();
  readonly route = listRoute(readDistributorQuery, writeDistributorQuery);
  readonly selection = computed(() => {
    const id = this.route.query().distributor;
    return id ? { _id: id } : null;
  });

  // Moving through the right table must not refetch the left table and vice versa.
  readonly distributorQuery = computed<NamedQueryDto>(
    () => {
      const { first, rows, name } = this.route.query();
      return { first, rows, name };
    },
    { equal: (a, b) => a.first === b.first && a.name === b.name }
  );
  readonly distributorPage = pagedList(
    this.distributorQuery,
    (query) => this.distributors.getPage(query),
    this.route.page
  );

  readonly releaseQuery = computed<ReleaseQueryDto>(
    () => {
      const { releaseFirst, distributor } = this.route.query();
      return { first: releaseFirst, rows: 10, distributor };
    },
    { equal: (a, b) => a.first === b.first && a.distributor === b.distributor }
  );
  readonly releasePage = pagedList(
    this.releaseQuery,
    (query) =>
      query.distributor
        ? this.releases.getPage(query).pipe(withFlyerUpdates<ReleaseWithFlyersDto>(this.saved, updateRelease))
        : of({ data: [], totalRecords: 0 }),
    (first, replaceUrl) => this.route.change({ releaseFirst: first }, replaceUrl)
  );

  select(distributor: DistributorDto | null) {
    this.route.change({ distributor: distributor?._id, releaseFirst: 0 });
  }

  openDistributorDialog(item?: DistributorDto) {
    this.dialog.open(item).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.distributorPage.reload);
  }

  deleteDistributor(item: DistributorDto) {
    this.deletion.confirm({
      header: 'Usuń dystrybutora',
      message: `Czy usunąć dystrybutora „${item.name}”?`,
      success: `Usunięto dystrybutora „${item.name}”`,
      request: this.distributors.delete(item._id),
      onDeleted: () => {
        if (this.route.query().distributor === item._id) this.select(null);
        this.distributorPage.reload();
      },
    });
  }
}
