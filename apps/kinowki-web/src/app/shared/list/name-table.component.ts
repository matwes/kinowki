import { Component, DestroyRef, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { TableModule } from '@openng/optimus-ui/table';

import type { NamedCatalogApi } from '../../core/api/named-catalog-api';
import { CatalogDeleteService } from '../dialogs/catalog-delete.service';
import { type NamedItem, openNameDialog } from '../dialogs/name-dialog.component';
import { ListErrorComponent } from './list-error.component';
import { readNamedQuery, writeNamedQuery } from './list-query';
import { listRoute } from './list-route';
import { pagedList, trackById } from './list-state';
import { ScrollHeaderDirective } from './scroll-header.directive';

@Component({
  selector: 'app-name-table',
  providers: [ConfirmationService, DialogService, CatalogDeleteService],
  templateUrl: './name-table.component.html',
  styleUrl: './name-table.component.sass',
  imports: [ScrollHeaderDirective, ButtonModule, ConfirmDialogModule, InputTextModule, ListErrorComponent, TableModule],
})
export class NameTableComponent {
  private readonly dialogs = inject(DialogService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly destroyRef = inject(DestroyRef);

  readonly api = input.required<NamedCatalogApi<NamedItem, { name: string }>>();
  readonly label = input.required<string>();
  readonly deleteWarning = input.required<string>();

  readonly trackById = trackById;
  readonly route = listRoute(readNamedQuery, writeNamedQuery);
  readonly list = pagedList(this.route.query, (query) => this.api().getPage(query), this.route.page);

  edit(item?: NamedItem) {
    openNameDialog(this.dialogs, this.api(), this.label(), item)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(this.list.reload);
  }

  remove(item: NamedItem) {
    const label = this.label();
    this.deletion.confirm({
      header: `Usuń ${label}`,
      message: `Czy usunąć ${label} „${item.name}”? ${this.deleteWarning()}`,
      success: `Usunięto ${label} „${item.name}”`,
      request: this.api().delete(item),
      onDeleted: this.list.reload,
    });
  }
}
