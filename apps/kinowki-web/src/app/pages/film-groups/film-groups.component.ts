import { Component, DestroyRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';

import type { FilmGroupDto, NamedQueryDto } from '@kinowki/shared';
import { FilmGroupApiService } from '../../core/api';
import { NameTableComponent } from '../../shared/list/name-table.component';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { FilmGroupDialogService } from './film-group-dialog.service';

@Component({
  selector: 'app-film-groups',
  imports: [NameTableComponent],
  template: `<app-name-table [load]="load" (edit)="edit($event)" (remove)="remove($event)" />`,
  providers: [ConfirmationService, DialogService, CatalogDeleteService, FilmGroupDialogService],
})
export class FilmGroupsComponent {
  private readonly api = inject(FilmGroupApiService);
  private readonly dialog = inject(FilmGroupDialogService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly table = viewChild.required(NameTableComponent);

  readonly load = (query: NamedQueryDto) => this.api.getPage(query);

  edit(item?: FilmGroupDto) {
    this.dialog.open(item).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.table().list.reload);
  }

  remove(item: FilmGroupDto) {
    this.deletion.confirm({
      header: 'Usuń grupę',
      message: `Czy usunąć grupę „${item.name}”? Filmy z tej grupy pozostaną w katalogu.`,
      success: `Usunięto grupę „${item.name}”`,
      request: this.api.delete(item._id),
      onDeleted: this.table().list.reload,
    });
  }
}
