import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, pattern, required, validate } from '@angular/forms/signals';
import type { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';

import {
  type ApiResponseDto,
  type DistributorDto,
  distributorLogoMaxLength,
  distributorLogoPattern,
} from '@kinowki/shared';
import { DistributorApiService } from '../../core/api';
import { DistributorLogoComponent } from '../../shared/components/distributor-logo.component';
import { injectCatalogForm, openCatalogDialog } from '../../shared/dialogs/catalog-dialog';
import { CatalogDialogActionsComponent } from '../../shared/dialogs/catalog-dialog-actions.component';
import { fieldClasses } from '../../shared/dialogs/field-classes';

type EditableDistributor = Pick<DistributorDto, '_id' | 'name' | 'logo' | 'revision'>;

@Component({
  selector: 'app-distributor-dialog',
  providers: [fieldClasses],
  imports: [
    CatalogDialogActionsComponent,
    DistributorLogoComponent,
    FormField,
    FormRoot,
    IftaLabelModule,
    InputTextModule,
  ],
  template: `
    <form [formRoot]="form" (input)="dialog.error.set('')" [attr.inert]="dialog.saving() ? '' : null">
      <div class="formgrid grid m-2">
        <div class="field col-12">
          <p-iftalabel>
            <input id="name" pInputText fluid [formField]="form.name" />
            <label for="name">Nazwa</label>
          </p-iftalabel>
        </div>
        <div class="field col-12">
          <div class="flex align-items-center gap-3">
            <p-iftalabel class="flex-auto min-w-0">
              <input
                id="logo"
                pInputText
                fluid
                [formField]="form.logo"
                autocomplete="off"
                autocapitalize="none"
                spellcheck="false"
                aria-describedby="logo-help" />
              <label for="logo">Logo (opcjonalne)</label>
            </p-iftalabel>
            <app-distributor-logo #preview [name]="value().name" [logo]="value().logo.trim()" />
          </div>
          <small id="logo-help" class="block mt-2 text-color-secondary" aria-live="polite">
            @if (value().logo.trim() && form.logo().valid() && !preview.src()) {
              Nie udało się wczytać logo. Sprawdź nazwę pliku w katalogu logos.
            } @else {
              Podaj samą nazwę pliku z katalogu logos, np. kino-swiat.png.
            }
          </small>
        </div>
      </div>
      <app-catalog-dialog-actions [dialog]="dialog" />
    </form>
  `,
})
export class DistributorDialogComponent {
  private readonly api = inject(DistributorApiService);
  readonly dialog = injectCatalogForm<{ item?: EditableDistributor }, ApiResponseDto<DistributorDto>>();
  private readonly item = this.dialog.data.item;
  readonly value = signal({ name: this.item?.name ?? '', logo: this.item?.logo ?? '' });
  readonly form = form(
    this.value,
    ({ name, logo }) => {
      required(name);
      pattern(name, /\S/);
      maxLength(name, 250);
      maxLength(logo, distributorLogoMaxLength);
      validate(logo, ({ value }) => {
        const file = value().trim();
        return !file || distributorLogoPattern.test(file) ? null : { kind: 'filename' };
      });
    },
    {
      submission: {
        action: () => {
          const { name, logo } = this.value();
          const input = { name: name.trim(), logo: logo.trim() || null };
          return this.dialog.save(
            this.item
              ? this.api.update(this.item._id, { ...input, revision: this.item.revision })
              : this.api.create(input)
          );
        },
        onInvalid: () =>
          this.dialog.error.set(
            this.form.name().invalid()
              ? 'Podaj nazwę o długości do 250 znaków.'
              : 'Nazwa pliku powinna zawierać tylko małe litery bez polskich znaków, cyfry i myślniki oraz rozszerzenie .png, .ico, .webp, .jpg lub .jpeg.'
          ),
      },
    }
  );
}

export function openDistributorDialog(dialogs: DialogService, item?: EditableDistributor) {
  return openCatalogDialog(dialogs, DistributorDialogComponent, {
    header: item ? 'Edytuj dystrybutora' : 'Dodaj dystrybutora',
    width: '32rem',
    breakpoints: { '580px': '95vw' },
    data: { item },
  });
}
