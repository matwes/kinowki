import { I18nPluralPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { TableModule } from '@openng/optimus-ui/table';

import {
  type DistributorDto,
  type DistributorQueryDto,
  recentReleaseLimit,
  type ReleaseQueryDto,
} from '@kinowki/shared';
import { DistributorApiService } from '../../core/api';
import { DistributorLogoComponent } from '../../shared/components/distributor-logo.component';
import { openCatalogDialog } from '../../shared/dialogs/catalog-dialog';
import { FlyerProbabilityComponent } from '../../shared/components/probability-badge';
import { trackById, ListErrorComponent, listRoute, pagedList } from '../../shared/list';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { DistributorReleasesComponent } from './distributor-releases.component';
import { DistributorDialogComponent } from './distributor-dialog.component';
import { readDistributorQuery, writeDistributorQuery } from './distributor-query';

@Component({
  selector: 'app-distributors',
  templateUrl: './distributors.component.html',
  styleUrl: './distributors.component.sass',
  imports: [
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
  providers: [ConfirmationService, DialogService, CatalogDeleteService],
})
export class DistributorsComponent {
  private readonly distributors = inject(DistributorApiService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly dialogs = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackById = trackById;
  readonly currentYear = new Date().getUTCFullYear();
  readonly releaseCountLabels = { one: '# premiera', few: '# premiery', other: '# premier' };
  readonly filters = [
    { label: 'Wszyscy', value: undefined },
    { label: 'Aktywni', value: 'active' },
    { label: 'Archiwum', value: 'archive' },
  ] as const;
  readonly recentReleaseLimit = recentReleaseLimit;
  readonly route = listRoute(readDistributorQuery, writeDistributorQuery);
  readonly selection = computed(() => {
    const id = this.route.query().distributor;
    return id ? { _id: id } : null;
  });

  // Moving through the right table must not refetch the left table and vice versa.
  readonly distributorQuery = computed<DistributorQueryDto>(
    () => {
      const { first, rows, name, activity } = this.route.query();
      return { first, rows, name, activity };
    },
    { equal: (a, b) => a.first === b.first && a.name === b.name && a.activity === b.activity }
  );
  readonly distributorPage = pagedList(
    this.distributorQuery,
    (query) => this.distributors.getPage(query),
    this.route.page
  );
  readonly selectedName = computed(() => {
    const id = this.selection()?._id;
    return this.distributorPage.state().data.find((item) => item._id === id)?.name;
  });

  readonly releaseQuery = computed<ReleaseQueryDto>(
    () => {
      const { releaseFirst, distributor } = this.route.query();
      return { first: releaseFirst, rows: 10, distributor };
    },
    { equal: (a, b) => a.first === b.first && a.distributor === b.distributor }
  );

  select(distributor: DistributorDto | null) {
    this.route.change({ distributor: distributor?._id, releaseFirst: 0 });
  }

  openDistributorDialog(item?: DistributorDto) {
    openCatalogDialog(this.dialogs, DistributorDialogComponent, {
      header: item ? 'Edytuj dystrybutora' : 'Dodaj dystrybutora',
      width: '32rem',
      breakpoints: { '580px': '95vw' },
      data: { item },
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(this.distributorPage.reload);
  }

  deleteDistributor(item: DistributorDto) {
    this.deletion.confirm({
      header: 'Usuń dystrybutora',
      message: `Czy usunąć dystrybutora „${item.name}”?`,
      success: `Usunięto dystrybutora „${item.name}”`,
      request: this.distributors.delete(item),
      onDeleted: () => {
        if (this.route.query().distributor === item._id) this.select(null);
        this.distributorPage.reload();
      },
    });
  }
}
