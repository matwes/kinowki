import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, minLength } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CheckboxModule } from '@openng/optimus-ui/checkbox';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MultiSelectModule } from '@openng/optimus-ui/multiselect';
import { SelectModule } from '@openng/optimus-ui/select';

import {
  type CreateFlyerDto,
  type FlyerDto,
  FlyerOrientation,
  type TagDto,
  flyerKinds,
  flyerSizes,
  flyerTypes,
} from '@kinowki/shared';
import { FlyerApiService } from '../../../core/api';
import { fieldClasses } from '../../../shared/dialogs/field-classes';
import { injectCatalogForm } from '../../../shared/dialogs/catalog-dialog';
import { CatalogDialogActionsComponent } from '../../../shared/dialogs/catalog-dialog-actions.component';
import { OptimusFieldDirective } from '../../../shared/directives/optimus-field.directive';
import { FlyerImagesComponent } from './flyer-images.component';
import { ReleaseSearchComponent } from './release-search';

interface FlyerDialogData {
  item?: FlyerDto;
  tags: TagDto[];
}

@Component({
  providers: [fieldClasses],
  selector: 'app-flyer-dialog',
  templateUrl: './flyer-dialog.component.html',
  styleUrl: './flyer-dialog.component.sass',
  imports: [
    ButtonModule,
    CatalogDialogActionsComponent,
    CheckboxModule,
    FlyerImagesComponent,
    FormField,
    FormRoot,
    IftaLabelModule,
    InputTextModule,
    MultiSelectModule,
    OptimusFieldDirective,
    ReleaseSearchComponent,
    SelectModule,
  ],
})
export class FlyerDialogComponent {
  private readonly api = inject(FlyerApiService);
  readonly dialog = injectCatalogForm<FlyerDialogData>();
  private readonly item = this.dialog.data.item;
  readonly initial = this.item?.releases ?? [];
  readonly options = {
    flyerKinds,
    flyerSizes,
    flyerOrientations: [
      { value: FlyerOrientation.PORTRAIT, label: 'Pionowa' },
      { value: FlyerOrientation.LANDSCAPE, label: 'Pozioma' },
      { value: FlyerOrientation.SQUARE, label: 'Kwadratowa' },
    ],
    flyerTypes,
    tags: this.dialog.data.tags,
  };
  private readonly value = signal({
    releases: this.initial.map(({ _id }) => _id),
    kind: this.item?.kind ?? 1,
    kindNote: this.item?.kindNote ?? '',
    type: this.item ? (this.item.type ?? null) : 1,
    size: this.item ? (this.item.size ?? null) : 500,
    orientation: this.item ? (this.item.orientation ?? null) : FlyerOrientation.PORTRAIT,
    tags: this.item?.tags.map((tag) => tag._id) ?? [],
    note: this.item?.note ?? '',
    images: (this.item?.images ?? []).map(({ original, thumbnail }) => ({ original, thumbnail: thumbnail ?? '' })),
    highlight: this.item?.highlight ?? null,
  });
  readonly form = form(
    this.value,
    ({ releases }) => {
      minLength(releases, 1, { message: 'Wybierz co najmniej jedną premierę.' });
      maxLength(releases, 100, { message: 'Wybierz maksymalnie 100 premier.' });
    },
    {
      submission: {
        action: () => this.save(),
        onInvalid: (fields) => this.dialog.error.set(fields().errorSummary()[0]?.message ?? 'Sprawdź dane ulotki.'),
      },
    }
  );

  addSeparator() {
    this.form.note().value.update((note) => `${note} • `);
  }

  private save() {
    const value = this.value();
    const input: CreateFlyerDto = {
      ...value,
      type: value.type ?? undefined,
      orientation: value.orientation ?? undefined,
      kindNote: value.kindNote || (this.item?.kindNote ? '' : undefined),
      note: value.note || (this.item?.note ? '' : undefined),
      size: value.size ?? undefined,
      images: value.images.map(({ original, thumbnail }) => ({ original, thumbnail: thumbnail || undefined })),
      tags: value.tags ?? [],
      highlight: value.highlight ?? undefined,
    };
    return this.dialog.save(
      this.item
        ? this.api.update(this.item._id, { ...input, size: this.item.size === undefined ? input.size : value.size })
        : this.api.create(input)
    );
  }
}
