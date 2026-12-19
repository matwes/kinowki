import { Component, inject } from '@angular/core';

import { TagApiService } from '../../core/api';
import { NameTableComponent } from '../../shared/list/name-table.component';

@Component({
  selector: 'app-tags',
  imports: [NameTableComponent],
  template: `<app-name-table [api]="api" label="tag" deleteWarning="Tag zostanie odpięty od wszystkich ulotek." />`,
})
export class TagsComponent {
  readonly api = inject(TagApiService);
}
