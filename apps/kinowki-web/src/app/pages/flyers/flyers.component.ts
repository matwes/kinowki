import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { disabled, form } from '@angular/forms/signals';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DataViewModule } from '@openng/optimus-ui/dataview';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { SelectModule } from '@openng/optimus-ui/select';

import { type FlyerDto, type FlyerQueryDto, type FlyerReleaseDto, flyerKinds, flyerTypes } from '@kinowki/shared';
import { FlyerApiService, FlyerSizeApiService } from '../../core/api';
import { LargeFlyerComponent } from '../../shared/components/flyer-tile/large-flyer.component';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { OptimusFieldDirective } from '../../shared/directives/optimus-field.directive';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import {
  EmptyFlyersComponent,
  FlyerSearchComponent,
  ListErrorComponent,
  listRoute,
  listState,
  pagedList,
  ScrollHeaderDirective,
} from '../../shared/list';
import { updateFlyer } from '../../shared/utils/flyer-updates';
import { FlyerDialogService } from './flyer-dialog';
import { ReleaseGalleryComponent } from './release-gallery.component';
import { flyerSorts, readFlyerQuery, writeFlyerQuery } from './flyer-query';

const sizeGroups = [
  { value: 'a6', label: 'A6' },
  { value: 'smaller', label: 'Mniejsze od A6' },
  { value: 'larger', label: 'Większe od A6' },
  { value: 'unknown', label: 'Nieznany rozmiar' },
];

@Component({
  selector: 'app-flyers',
  templateUrl: './flyers.component.html',
  styleUrl: './flyers.component.sass',
  imports: [
    ScrollHeaderDirective,
    ButtonModule,
    ConfirmDialogModule,
    DataViewModule,
    EmptyFlyersComponent,
    FlyerSearchComponent,
    LargeFlyerComponent,
    ListErrorComponent,
    OptimusFieldDirective,
    ReleaseGalleryComponent,
    SelectModule,
    VisibleToDirective,
  ],
  providers: [ConfirmationService, DialogService, CatalogDeleteService, FlyerDialogService],
})
export class FlyersComponent {
  private readonly flyers = inject(FlyerApiService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly dialog = inject(FlyerDialogService);

  readonly flyerKinds = flyerKinds;
  readonly flyerTypes = flyerTypes;
  readonly sizes = inject(FlyerSizeApiService);
  readonly flyerSizes = computed(() => {
    const defaultId = this.sizes.defaultId();
    const selected = this.route.query().flyerSize;
    const items = this.sizes.options().filter(({ value }) => value !== defaultId);
    if (
      selected &&
      !sizeGroups.some((group) => group.value === selected) &&
      !this.sizes.unavailable() &&
      !this.sizes.labels().has(selected)
    ) {
      items.push({ value: selected, label: 'Usunięty rozmiar' });
    }
    return [
      { label: 'Ogólne', items: sizeGroups },
      { label: 'Konkretne rozmiary', items },
    ];
  });
  readonly sorts = flyerSorts;
  readonly route = listRoute(readFlyerQuery, writeFlyerQuery);
  readonly gallery = signal<{ release: FlyerReleaseDto; flyerId: string } | null>(null);
  readonly expanded = signal(false);
  readonly filterCount = computed(() => {
    const { flyerSize, flyerType, flyerKind, flyerTags } = this.route.query();
    return [flyerSize, flyerType, flyerKind, flyerTags].filter((value) => value != null).length;
  });
  readonly filtered = computed(() => !!this.route.query().filterName || this.filterCount() > 0);
  readonly tagOptions = this.dialog.tags.items;
  readonly tags = listState(() => this.dialog.tags.load$);
  readonly tagsUnavailable = computed(() => this.tags.state().loading || !!this.tags.state().error);
  readonly editorUnavailable = computed(() => this.tagsUnavailable() || this.sizes.unavailable());
  readonly filters = form(
    linkedSignal(() => {
      const query = this.route.query();
      return {
        flyerSize: query.flyerSize === this.sizes.defaultId() ? 'a6' : (query.flyerSize ?? null),
        flyerType: query.flyerType ?? null,
        flyerKind: query.flyerKind ?? null,
        flyerTags: query.flyerTags ?? null,
        sort: query.sort ?? null,
      };
    }),
    (path) => {
      disabled(path.flyerTags, { when: this.tagsUnavailable });
      disabled(path.flyerSize, { when: this.sizes.unavailable });
    }
  );
  readonly flyersPage = pagedList(
    this.route.query,
    (query: FlyerQueryDto) => this.flyers.getPage(query),
    this.route.page,
    updateFlyer
  );

  constructor() {
    this.dialog.onSaved(this.flyersPage.reload);
    this.sizes.load();
  }

  reset() {
    this.route.filter({
      filterName: undefined,
      flyerSize: undefined,
      flyerType: undefined,
      flyerKind: undefined,
      flyerTags: undefined,
    });
  }

  openFlyerDialog(item?: FlyerDto, duplicate = false) {
    if (this.editorUnavailable()) return;
    this.dialog.open(item, duplicate);
  }

  deleteFlyer(item: FlyerDto) {
    this.deletion.confirm({
      header: 'Usuń ulotkę',
      message: `Czy na pewno chcesz usunąć ulotkę „${item.filterName}”?`,
      success: `Usunięto ulotkę „${item.filterName}”`,
      request: this.flyers.delete(item),
      onDeleted: this.flyersPage.reload,
    });
  }
}
