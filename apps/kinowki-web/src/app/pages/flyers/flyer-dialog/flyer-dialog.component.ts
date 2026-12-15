import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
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
  type ImageDto,
  type TagDto,
  flyerKinds,
  flyerSizes,
  flyerTypes,
} from '@kinowki/shared';
import { FlyerApiService } from '../../../core/api';
import { injectCatalogForm } from '../../../shared/dialogs/catalog-dialog';
import { CatalogDialogActionsComponent } from '../../../shared/dialogs/catalog-dialog-actions.component';
import { flyerImages } from './flyer-images';
import { injectReleaseSearch, NextReleasePageDirective } from './release-search';

interface FlyerDialogData {
  item?: FlyerDto;
  tags: TagDto[];
}

@Component({
  selector: 'app-flyer-dialog',
  templateUrl: './flyer-dialog.component.html',
  styleUrl: './flyer-dialog.component.sass',
  imports: [
    ButtonModule,
    CatalogDialogActionsComponent,
    CheckboxModule,
    DatePipe,
    IftaLabelModule,
    InputTextModule,
    MultiSelectModule,
    NextReleasePageDirective,
    ReactiveFormsModule,
    SelectModule,
  ],
})
export class FlyerDialogComponent {
  private readonly api = inject(FlyerApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly dialog = injectCatalogForm<FlyerDialogData>();
  private readonly item = this.dialog.data.item;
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
  readonly releases = injectReleaseSearch(this.item?.releases ?? []);
  readonly images = this.fb.array((this.item?.images ?? []).map((image) => this.imageForm(image)));
  readonly form = this.fb.group({
    releases: this.releases.selection,
    kind: this.item?.kind ?? 1,
    kindNote: this.fb.control(this.item?.kindNote),
    type: this.fb.control(this.item ? this.item.type : 1),
    size: this.fb.control(this.item ? this.item.size : 500),
    orientation: this.fb.control(this.item ? this.item.orientation : FlyerOrientation.PORTRAIT),
    tags: this.fb.control(this.item?.tags.map((tag) => tag._id) ?? []),
    note: this.fb.control(this.item?.note),
    images: this.images,
    highlight: this.fb.control(this.item?.highlight),
  });

  private imageForm(image: ImageDto) {
    return this.fb.group({
      original: image.original,
      thumbnail: this.fb.control(image.thumbnail),
    });
  }

  addImage() {
    for (const image of flyerImages(this.releases.selected())) this.images.push(this.imageForm(image));
  }

  addSeparator() {
    const note = this.form.controls.note;
    note.setValue(`${note.value ?? ''} • `);
  }

  onSave() {
    if (this.dialog.saving()) return;
    const value = this.form.getRawValue();
    if (!value.releases.length) {
      this.dialog.error.set('Wybierz co najmniej jedną premierę.');
      return;
    }
    if (value.releases.length > 100) {
      this.dialog.error.set('Wybierz maksymalnie 100 premier.');
      return;
    }
    if (!this.form.valid) {
      this.form.markAllAsTouched();
      return;
    }
    const input: CreateFlyerDto = { ...value, tags: value.tags ?? [], highlight: value.highlight ?? undefined };
    this.dialog.save(this.item ? this.api.update(this.item._id, input) : this.api.create(input));
  }
}
