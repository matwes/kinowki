import { Component, inject } from '@angular/core';

import { FilmGroupApiService } from '../../core/api';
import { NameTableComponent } from '../../shared/list/name-table.component';

@Component({
  selector: 'app-film-groups',
  imports: [NameTableComponent],
  template: `<app-name-table [api]="api" label="grupę" deleteWarning="Filmy z tej grupy pozostaną w katalogu." />`,
})
export class FilmGroupsComponent {
  readonly api = inject(FilmGroupApiService);
}
