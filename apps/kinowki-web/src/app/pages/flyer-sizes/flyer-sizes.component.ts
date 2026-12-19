import { Component, computed, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { TableModule } from '@openng/optimus-ui/table';
import { map } from 'rxjs';

import { type AdminFlyerSizeDto, flyerSizeLabel } from '@kinowki/shared';
import { FlyerSizeApiService } from '../../core/api';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { openCatalogDialog } from '../../shared/dialogs/catalog-dialog';
import { ListErrorComponent } from '../../shared/list/list-error.component';
import { readNamedQuery, validFirst, writeNamedQuery } from '../../shared/list/list-query';
import { listRoute } from '../../shared/list/list-route';
import { listState } from '../../shared/list/list-state';
import { ScrollHeaderDirective } from '../../shared/list/scroll-header.directive';
import { FlyerSizeDialogComponent } from './flyer-size-dialog.component';
import { sizeGroupLabel } from './size-group-label';

function searchKey(value: string) {
  return value.toLowerCase().replace(/\s+/g, '').replaceAll(',', '.').replaceAll('×', 'x');
}

function sizeRow(size: AdminFlyerSizeDto) {
  const label = flyerSizeLabel(size);
  const dimensions = `${size.width} × ${size.height} mm`;
  const cm = flyerSizeLabel({ width: size.width, height: size.height });
  const reversedCm = flyerSizeLabel({ width: size.height, height: size.width });
  const reversedMm = `${size.height}×${size.width} mm`;
  return {
    ...size,
    label,
    dimensions,
    group: sizeGroupLabel(size),
    search: [label, dimensions, cm, reversedCm, reversedMm].map(searchKey),
  };
}

@Component({
  selector: 'app-flyer-sizes',
  imports: [ButtonModule, ConfirmDialogModule, InputTextModule, ListErrorComponent, ScrollHeaderDirective, TableModule],
  templateUrl: './flyer-sizes.component.html',
  styleUrl: './flyer-sizes.component.sass',
  providers: [ConfirmationService, DialogService, CatalogDeleteService],
})
export class FlyerSizesComponent {
  private readonly api = inject(FlyerSizeApiService);
  private readonly dialogs = inject(DialogService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly destroyRef = inject(DestroyRef);
  readonly route = listRoute(readNamedQuery, writeNamedQuery);
  readonly list = listState(() =>
    this.api.getAdmin().pipe(
      map((sizes) => ({
        data: sizes.map(sizeRow),
        totalRecords: sizes.length,
      }))
    )
  );
  readonly items = computed(() => {
    const key = searchKey(this.route.query().name ?? '');
    const sizes = this.list.state().data;
    if (!key) return sizes;
    // Keep 5×15 cm distinct from 10.5×15 cm when searching by a pair of dimensions.
    const pair = /^\d+(?:\.\d+)?x/.test(key);
    return sizes.filter((item) => item.search.some((text) => (pair ? text.startsWith(key) : text.includes(key))));
  });
  readonly first = computed(() => validFirst(this.route.query(), this.items().length));

  edit(item?: AdminFlyerSizeDto) {
    if (item?.isDefault) return;
    openCatalogDialog(this.dialogs, FlyerSizeDialogComponent, {
      header: item ? 'Edytuj rozmiar' : 'Dodaj rozmiar',
      width: '32rem',
      breakpoints: { '580px': '95vw' },
      data: { item },
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(this.list.reload);
  }

  remove(item: AdminFlyerSizeDto) {
    if (item.count || item.isDefault) return;
    const label = flyerSizeLabel(item);
    this.deletion.confirm({
      header: 'Usuń rozmiar',
      message: `Czy usunąć rozmiar „${label}”?`,
      success: `Usunięto rozmiar „${label}”`,
      request: this.api.delete(item),
      onDeleted: this.list.reload,
    });
  }
}
