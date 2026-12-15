import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DataViewModule } from '@openng/optimus-ui/dataview';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { SelectModule } from '@openng/optimus-ui/select';
import { Subject, map } from 'rxjs';

import {
  type FlyerDto,
  type FlyerWithStatusesDto,
  type ReleaseDto,
  type SavedFlyerStatusDto,
  flyerKinds,
  flyerSizes,
  flyerTypes,
} from '@kinowki/shared';
import { FlyerApiService, TagApiService } from '../../core/api';
import { ListErrorComponent, listRoute, listState, pagedList } from '../../shared/list';
import { BigFlyerComponent } from '../../shared/components/big-flyer';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { UserFlyerStatusClassDirective } from '../../shared/directives/user-flyer-status-color';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { withFlyerUpdates, updateFlyer } from '../../shared/utils/flyer-updates';
import { FlyerDialogService } from './flyer-dialog';
import { flyerSorts, readFlyerQuery, writeFlyerQuery } from './flyer-query';

type FlyerRow = FlyerWithStatusesDto<ReleaseDto & { distributorsLabel: string }>;

function flyerRow(flyer: FlyerWithStatusesDto): FlyerRow {
  return {
    ...flyer,
    releases: flyer.releases.map((release) => ({
      ...release,
      distributorsLabel: [...new Set(release.distributors.map((d) => d.name))].join(' • '),
    })),
  };
}

@Component({
  selector: 'app-flyers',
  templateUrl: './flyers.component.html',
  styleUrl: './flyers.component.sass',
  imports: [
    BigFlyerComponent,
    ButtonModule,
    ConfirmDialogModule,
    DataViewModule,
    FormsModule,
    InputTextModule,
    ListErrorComponent,
    ReleaseDatePipe,
    RouterLink,
    SelectModule,
    UserFlyerStatusClassDirective,
    VisibleToDirective,
  ],
  providers: [ConfirmationService, DialogService, CatalogDeleteService, FlyerDialogService],
})
export class FlyersComponent {
  private readonly flyers = inject(FlyerApiService);
  private readonly tagApi = inject(TagApiService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly dialog = inject(FlyerDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly flyerKinds = flyerKinds;
  readonly flyerTypes = flyerTypes;
  readonly flyerSizes = flyerSizes;
  readonly sorts = flyerSorts;
  readonly saved = new Subject<SavedFlyerStatusDto>();
  readonly route = listRoute(readFlyerQuery, writeFlyerQuery);
  readonly tags = listState(() => this.tagApi.getAll());
  readonly flyersPage = pagedList(
    this.route.query,
    (query) =>
      this.flyers.getPage(query).pipe(
        map((page) => ({ ...page, data: page.data.map(flyerRow) })),
        withFlyerUpdates<FlyerRow>(this.saved, updateFlyer)
      ),
    this.route.page
  );

  openFlyerDialog(item?: FlyerDto) {
    const tags = this.tags.state();
    if (tags.error || tags.loading) return;
    this.dialog.open(tags.data, item).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.flyersPage.reload);
  }

  deleteFlyer(item: FlyerDto) {
    this.deletion.confirm({
      header: 'Usuń ulotkę',
      message: `Czy na pewno chcesz usunąć ulotkę „${item.filterName}”?`,
      success: `Usunięto ulotkę „${item.filterName}”`,
      request: this.flyers.delete(item._id),
      onDeleted: this.flyersPage.reload,
    });
  }
}
