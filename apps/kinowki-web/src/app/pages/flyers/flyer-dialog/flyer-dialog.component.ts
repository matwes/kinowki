import { Component, DestroyRef, inject, signal, type Signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, minLength } from '@angular/forms/signals';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CheckboxModule } from '@openng/optimus-ui/checkbox';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MultiSelectModule } from '@openng/optimus-ui/multiselect';
import { SelectModule } from '@openng/optimus-ui/select';

import {
  type ApiResponseDto,
  type StoredFlyerDto,
  type CreateFlyerDto,
  type FlyerDto,
  FlyerOrientation,
  type TagDto,
  flyerKinds,
  flyerTypes,
  maxFlyerReleases,
} from '@kinowki/shared';
import { FlyerApiService, FlyerSizeApiService, TagApiService } from '../../../core/api';
import { openNameDialog } from '../../../shared/dialogs/name-dialog.component';
import { fieldClasses } from '../../../shared/dialogs/field-classes';
import { injectCatalogForm } from '../../../shared/dialogs/catalog-dialog';
import { CatalogDialogActionsComponent } from '../../../shared/dialogs/catalog-dialog-actions.component';
import { optionalValue } from '../../../shared/utils/optional-value';
import { OptimusFieldDirective } from '../../../shared/directives/optimus-field.directive';
import { openFlyerSizeDialog } from '../../flyer-sizes/flyer-size-dialog.component';
import { FlyerImagesComponent } from './flyer-images.component';
import { ReleaseSearchComponent } from './release-search';

interface FlyerDialogData {
  item?: FlyerDto;
  duplicate: boolean;
  tags: Signal<TagDto[]>;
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
  private readonly dialogs = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(FlyerApiService);
  private readonly sizes = inject(FlyerSizeApiService);
  private readonly tags = inject(TagApiService);
  readonly dialog = injectCatalogForm<FlyerDialogData, ApiResponseDto<StoredFlyerDto>>();
  private readonly source = this.dialog.data.item;
  private readonly item = this.dialog.data.duplicate ? undefined : this.source;
  readonly initial = this.source?.releases ?? [];
  readonly options = {
    flyerKinds,
    flyerSizes: this.sizes.options,
    flyerOrientations: [
      { value: FlyerOrientation.PORTRAIT, label: 'Pionowa' },
      { value: FlyerOrientation.LANDSCAPE, label: 'Pozioma' },
      { value: FlyerOrientation.SQUARE, label: 'Kwadratowa' },
    ],
    flyerTypes,
    maxFlyerReleases,
    tags: this.dialog.data.tags,
  };
  private readonly value = signal({
    releases: this.initial.map(({ _id }) => _id),
    kind: this.source?.kind ?? 1,
    kindNote: this.item?.kindNote ?? '',
    type: this.source ? (this.source.type ?? null) : 1,
    size: this.source ? (this.source.size ?? null) : this.sizes.defaultId(),
    orientation: this.source ? (this.source.orientation ?? null) : FlyerOrientation.PORTRAIT,
    tags: this.source?.tags.map((tag) => tag._id) ?? [],
    note: this.item?.note ?? '',
    images: (this.item?.images ?? []).map(({ original, thumbnail }) => ({ original, thumbnail: thumbnail ?? '' })),
    highlight: this.item?.highlight ?? null,
  });
  readonly form = form(
    this.value,
    ({ releases }) => {
      minLength(releases, 1, { message: 'Wybierz co najmniej jedną premierę.' });
      maxLength(releases, maxFlyerReleases, { message: `Wybierz maksymalnie ${maxFlyerReleases} premier.` });
    },
    {
      submission: {
        action: () => this.save(),
        onInvalid: (fields) => this.dialog.error.set(fields().errorSummary()[0]?.message ?? 'Sprawdź dane ulotki.'),
      },
    }
  );

  addTag() {
    openNameDialog(this.dialogs, this.tags, 'tag')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ data }) => this.form.tags().value.update((current) => [...(current ?? []), data._id]));
  }

  addSize() {
    openFlyerSizeDialog(this.dialogs)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((size) => this.form.size().value.set(size._id));
  }

  addSeparator() {
    this.form.note().value.update((note) => `${note} • `);
  }

  private save() {
    const value = this.value();
    const input: CreateFlyerDto = {
      ...value,
      type: optionalValue(value.type, this.item?.type),
      orientation: optionalValue(value.orientation, this.item?.orientation),
      kindNote: optionalValue(value.kindNote, this.item?.kindNote),
      note: optionalValue(value.note, this.item?.note),
      size: optionalValue(value.size, this.item?.size),
      images: value.images.map(({ original, thumbnail }) => ({ original, thumbnail: thumbnail || undefined })),
      tags: value.tags ?? [],
      highlight: value.highlight ?? undefined,
    };
    return this.dialog.save(
      this.item ? this.api.update(this.item._id, { ...input, revision: this.item.revision }) : this.api.create(input)
    );
  }
}
