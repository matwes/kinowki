import { Component, input, output } from '@angular/core';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { TableModule } from '@openng/optimus-ui/table';
import type { Observable } from 'rxjs';

import type { CatalogRecord, NamedQueryDto, PageDto } from '@kinowki/shared';
import { ListErrorComponent } from './list-error.component';
import { readNamedQuery, writeNamedQuery } from './list-query';
import { listRoute } from './list-route';
import { pagedList, trackById } from './list-state';

interface NamedItem extends CatalogRecord {
  name: string;
}

@Component({
  selector: 'app-name-table',
  templateUrl: './name-table.component.html',
  styleUrl: './name-table.component.sass',
  imports: [ButtonModule, ConfirmDialogModule, InputTextModule, ListErrorComponent, TableModule],
})
export class NameTableComponent {
  readonly trackById = trackById;
  readonly load = input.required<(query: NamedQueryDto) => Observable<PageDto<NamedItem>>>();
  readonly edit = output<NamedItem | undefined>();
  readonly remove = output<NamedItem>();

  readonly route = listRoute(readNamedQuery, writeNamedQuery);
  readonly list = pagedList(this.route.query, (query) => this.load()(query), this.route.page);
}
