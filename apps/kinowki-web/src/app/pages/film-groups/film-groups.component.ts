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
import { FilmGroupDto } from '@kinowki/shared';
import { FilmGroupService } from '../../services';
import { notEmpty } from '../../utils';
import { FilmGroupDialogComponent } from './film-group-dialog';

@UntilDestroy()
@Component({
  selector: 'app-film-groups',
  templateUrl: './film-groups.component.html',
  styleUrl: './film-groups.component.sass',
  imports: [ButtonModule, CommonModule, ConfirmDialogModule, FormsModule, InputTextModule, TableModule, ToolbarModule],
  providers: [ConfirmationService, DialogService, CatalogDeleteService],
})
export class FilmGroupsComponent {
  private readonly deletion = inject(CatalogDeleteService);
  private readonly dialogService = inject(DialogService);
  private readonly filmGroupService = inject(FilmGroupService);

  event?: TableLazyLoadEvent;
  lazyEvent = new Subject<TableLazyLoadEvent>();

  data$ = this.lazyEvent.pipe(
    switchMap((lazyEvent) => this.filmGroupService.getAll(lazyEvent)),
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

  openFilmGroupDialog(item?: FilmGroupDto) {
    this.dialogService
      .open(FilmGroupDialogComponent, {
        data: { item },
        header: item ? 'Edytuj grupę' : 'Dodaj grupę',
        width: '40%',
        closeOnEscape: false,
        modal: true,
      })
      ?.onClose.pipe(
        untilDestroyed(this),
        filter(notEmpty),
        switchMap((data) => (item ? this.filmGroupService.update(item._id, data) : this.filmGroupService.create(data))),
        tap(() => this.lazyLoad())
      )
      .subscribe();
  }

  deleteFilmGroup(item: FilmGroupDto) {
    this.deletion.confirm({
      header: 'Usuń grupę',
      message: `Czy usunąć grupę „${item.name}”? Filmy z tej grupy pozostaną w katalogu.`,
      success: `Usunięto grupę „${item.name}”`,
      request: this.filmGroupService.delete(item._id),
      onDeleted: () => this.lazyLoad(),
    });
  }
}
