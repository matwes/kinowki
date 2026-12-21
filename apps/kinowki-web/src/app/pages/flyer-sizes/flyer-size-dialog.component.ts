import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, max, maxLength, min, required, validate } from '@angular/forms/signals';
import type { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';

import { type FlyerSizeDto, type AdminFlyerSizeDto, flyerSizeLabel, normalizeFlyerSize } from '@kinowki/shared';
import { FlyerSizeApiService } from '../../core/api';
import { injectCatalogForm, openCatalogDialog } from '../../shared/dialogs/catalog-dialog';
import { CatalogDialogActionsComponent } from '../../shared/dialogs/catalog-dialog-actions.component';
import { fieldClasses } from '../../shared/dialogs/field-classes';
import { sizeGroupLabel } from './size-group-label';

@Component({
  selector: 'app-flyer-size-dialog',
  providers: [fieldClasses],
  imports: [CatalogDialogActionsComponent, FormField, FormRoot, IftaLabelModule, InputTextModule],
  template: `
    <form [formRoot]="form" [attr.inert]="dialog.saving() ? '' : null">
      <div class="formgrid grid m-2">
        <div class="field col-6">
          <p-iftalabel>
            <input id="width" pInputText fluid type="number" inputmode="numeric" [formField]="form.width" />
            <label for="width">Szerokość (mm)</label>
          </p-iftalabel>
        </div>
        <div class="field col-6">
          <p-iftalabel>
            <input id="height" pInputText fluid type="number" inputmode="numeric" [formField]="form.height" />
            <label for="height">Wysokość (mm)</label>
          </p-iftalabel>
        </div>
        <div class="field col-12">
          <p-iftalabel>
            <input id="name" pInputText fluid [formField]="form.name" />
            <label for="name">Nazwa (opcjonalna)</label>
          </p-iftalabel>
        </div>
        <div class="field col-12 text-color-secondary">
          Wymiary zaokrąglamy do 5 mm i zapisujemy krótszy bok jako pierwszy.
          <div class="mt-2 text-color font-bold" aria-live="polite">{{ preview() }}</div>
          @if (item?.count; as count) {
            <div class="mt-2">Zmiana obejmie wszystkie ulotki w tym rozmiarze ({{ count }}).</div>
          }
        </div>
      </div>
      <app-catalog-dialog-actions [dialog]="dialog" />
    </form>
  `,
  styleUrl: './flyer-size-dialog.component.sass',
})
export class FlyerSizeDialogComponent {
  private readonly api = inject(FlyerSizeApiService);
  readonly dialog = injectCatalogForm<{ item?: AdminFlyerSizeDto }, FlyerSizeDto>();
  readonly item = this.dialog.data.item;
  private readonly value = signal({
    width: this.item?.width ?? null,
    height: this.item?.height ?? null,
    name: this.item?.name ?? '',
  });
  readonly form = form(
    this.value,
    ({ width, height, name }) => {
      for (const side of [width, height]) {
        required(side);
        min(side, 5);
        max(side, 9995);
        validate(side, ({ value }) => (Number.isInteger(value()) ? null : { kind: 'integer' }));
      }
      maxLength(name, 50);
    },
    {
      submission: {
        action: () => this.save(),
        onInvalid: () =>
          this.dialog.error.set('Podaj wymiary od 5 do 9995 mm w liczbach całkowitych. Nazwa może mieć do 50 znaków.'),
      },
    }
  );

  private readonly input = computed(() => {
    const { width, height, name } = this.value();
    if (width === null || height === null || this.form().invalid()) return null;
    return { ...normalizeFlyerSize(width, height), name: name.trim() || null };
  });

  readonly preview = computed(() => {
    const input = this.input();
    if (!input) return '';
    const dimensions = input.name ? ` · ${input.width} × ${input.height} mm` : '';
    return `${flyerSizeLabel(input)}${dimensions} · ${sizeGroupLabel(input)}`;
  });

  private async save() {
    const input = this.input();
    if (!input) return;
    return this.dialog.save(
      this.item ? this.api.update(this.item._id, { ...input, revision: this.item.revision }) : this.api.create(input)
    );
  }
}

export function openFlyerSizeDialog(dialogs: DialogService, item?: AdminFlyerSizeDto) {
  return openCatalogDialog(dialogs, FlyerSizeDialogComponent, {
    header: item ? 'Edytuj rozmiar' : 'Dodaj rozmiar',
    width: '32rem',
    breakpoints: { '580px': '95vw' },
    data: { item },
  });
}
