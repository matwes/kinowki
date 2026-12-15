import { Component, DestroyRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';

import type { TagDto, NamedQueryDto } from '@kinowki/shared';
import { TagApiService } from '../../core/api';
import { NameTableComponent } from '../../shared/list/name-table.component';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { TagDialogService } from './tag-dialog.service';

@Component({
  selector: 'app-tags',
  imports: [NameTableComponent],
  template: `<app-name-table [load]="load" (edit)="edit($event)" (remove)="remove($event)" />`,
  providers: [ConfirmationService, DialogService, CatalogDeleteService, TagDialogService],
})
export class TagsComponent {
  private readonly api = inject(TagApiService);
  private readonly dialog = inject(TagDialogService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly table = viewChild.required(NameTableComponent);

  readonly load = (query: NamedQueryDto) => this.api.getPage(query);

  edit(item?: TagDto) {
    this.dialog.open(item).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.table().list.reload);
  }

  remove(item: TagDto) {
    this.deletion.confirm({
      header: 'Usuń tag',
      message: `Czy usunąć tag „${item.name}”? Tag zostanie odpięty od wszystkich ulotek.`,
      success: `Usunięto tag „${item.name}”`,
      request: this.api.delete(item._id),
      onDeleted: this.table().list.reload,
    });
  }
}
