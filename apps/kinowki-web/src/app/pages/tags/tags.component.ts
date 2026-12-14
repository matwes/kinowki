import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { type TableLazyLoadEvent, TableModule } from '@openng/optimus-ui/table';
import { ToolbarModule } from '@openng/optimus-ui/toolbar';
import { filter, map, shareReplay, Subject, switchMap, tap } from 'rxjs';

import { CatalogDeleteService } from '../../utils/catalog-delete.service';
import { TagDto } from '@kinowki/shared';
import { TagService } from '../../services';
import { notEmpty } from '../../utils';
import { TagDialogComponent } from './tag-dialog';

@UntilDestroy()
@Component({
  selector: 'app-tags',
  templateUrl: './tags.component.html',
  styleUrl: './tags.component.sass',
  imports: [ButtonModule, CommonModule, ConfirmDialogModule, FormsModule, InputTextModule, TableModule, ToolbarModule],
  providers: [ConfirmationService, DialogService, CatalogDeleteService],
})
export class TagsComponent {
  private readonly deletion = inject(CatalogDeleteService);
  private readonly dialogService = inject(DialogService);
  private readonly tagService = inject(TagService);

  event?: TableLazyLoadEvent;
  lazyEvent = new Subject<TableLazyLoadEvent>();

  data$ = this.lazyEvent.pipe(
    switchMap((lazyEvent) => this.tagService.getAll(lazyEvent)),
    shareReplay(1)
  );

  value$ = this.data$.pipe(map((res) => res.data));
  totalRecords$ = this.data$.pipe(map((res) => res.totalRecords));

  lazyLoad(event?: TableLazyLoadEvent) {
    if (event) {
      this.event = event;
    }
    if (this.event) {
      this.lazyEvent.next(this.event);
    }
  }

  openTagDialog(item?: TagDto) {
    this.dialogService
      .open(TagDialogComponent, {
        data: { item },
        header: item ? 'Edytuj tag' : 'Dodaj tag',
        width: '40%',
        closeOnEscape: false,
        modal: true,
      })
      ?.onClose.pipe(
        untilDestroyed(this),
        filter(notEmpty),
        switchMap((data) => (item ? this.tagService.update(item._id, data) : this.tagService.create(data))),
        tap(() => this.lazyLoad())
      )
      .subscribe();
  }

  deleteTag(item: TagDto) {
    this.deletion.confirm({
      header: 'Usuń tag',
      message: `Czy usunąć tag „${item.name}”? Tag zostanie odpięty od wszystkich ulotek.`,
      success: `Usunięto tag „${item.name}”`,
      request: this.tagService.delete(item._id),
      onDeleted: () => this.lazyLoad(),
    });
  }
}
