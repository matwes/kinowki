import { Component, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, pattern, required } from '@angular/forms/signals';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import type { DialogService } from '@openng/optimus-ui/dynamicdialog';
import type { Observable } from 'rxjs';

import type { ApiResponseDto, CatalogRecord } from '@kinowki/shared';
import type { NamedCatalogApi } from '../../core/api/named-catalog-api';
import { fieldClasses } from './field-classes';
import { injectCatalogForm, openCatalogDialog } from './catalog-dialog';
import { CatalogDialogActionsComponent } from './catalog-dialog-actions.component';

export interface NamedItem extends CatalogRecord {
  name: string;
}

interface NameDialogData {
  name?: string;
  save: (input: { name: string }) => Observable<ApiResponseDto<NamedItem>>;
}

@Component({
  providers: [fieldClasses],
  selector: 'app-name-dialog',
  imports: [CatalogDialogActionsComponent, FormField, FormRoot, IftaLabelModule, InputTextModule],
  template: `
    <form [formRoot]="form" [attr.inert]="dialog.saving() ? '' : null">
      <div class="formgrid grid m-2">
        <div class="field col-12">
          <p-iftalabel>
            <input pInputText fluid id="name" [formField]="form.name" />
            <label for="name">Nazwa</label>
          </p-iftalabel>
        </div>
      </div>
      <app-catalog-dialog-actions [dialog]="dialog" />
    </form>
  `,
})
export class NameDialogComponent {
  readonly dialog = injectCatalogForm<NameDialogData, ApiResponseDto<NamedItem>>();
  readonly form = form(
    signal({ name: this.dialog.data.name ?? '' }),
    ({ name }) => {
      required(name);
      pattern(name, /\S/);
      maxLength(name, 250);
    },
    {
      submission: {
        action: ({ name }) => this.dialog.save(this.dialog.data.save({ name: name().value().trim() })),
        onInvalid: () => this.dialog.error.set('Podaj nazwę o długości do 250 znaków.'),
      },
    }
  );
}

export function openNameDialog(
  dialogs: DialogService,
  api: NamedCatalogApi<NamedItem, { name: string }>,
  label: string,
  item?: NamedItem
) {
  return openCatalogDialog(dialogs, NameDialogComponent, {
    header: `${item ? 'Edytuj' : 'Dodaj'} ${label}`,
    width: '40%',
    breakpoints: { '850px': '90vw' },
    data: {
      name: item?.name,
      save: (input) => (item ? api.update(item._id, { ...input, revision: item.revision }) : api.create(input)),
    },
  });
}
