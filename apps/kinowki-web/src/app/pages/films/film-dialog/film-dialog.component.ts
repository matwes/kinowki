import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CheckboxModule } from '@openng/optimus-ui/checkbox';
import { DatePickerModule } from '@openng/optimus-ui/datepicker';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputNumberModule } from '@openng/optimus-ui/inputnumber';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MultiSelectModule } from '@openng/optimus-ui/multiselect';
import { SelectModule } from '@openng/optimus-ui/select';

import {
  type DistributorDto,
  type FilmGroupDto,
  type FilmReleaseDto,
  type FilmWithReleasesDto,
  genres,
  releaseTypes,
} from '@kinowki/shared';
import { FilmApiService } from '../../../core/api';
import { injectCatalogForm } from '../../../shared/dialogs/catalog-dialog';
import { CatalogDialogActionsComponent } from '../../../shared/dialogs/catalog-dialog-actions.component';
import { filmPayload, parseReleaseDate } from './film-payload';

interface FilmDialogData {
  item?: FilmWithReleasesDto;
  distributors: DistributorDto[];
  groups: FilmGroupDto[];
}

function releaseForm(fb: NonNullableFormBuilder, release?: FilmReleaseDto) {
  const { date, noDay } = release ? parseReleaseDate(release.date) : { date: null, noDay: false };
  return fb.group({
    _id: fb.control(release?._id),
    date: fb.control<Date | null>(date, Validators.required),
    noDay,
    distributors: fb.control(release?.distributors.map((d) => d._id) ?? []),
    releaseType: release?.releaseType ?? 1,
    note: fb.control(release ? release.note : ''),
  });
}

@Component({
  selector: 'app-film-dialog',
  templateUrl: './film-dialog.component.html',
  imports: [
    ButtonModule,
    CatalogDialogActionsComponent,
    CheckboxModule,
    DatePickerModule,
    IftaLabelModule,
    InputNumberModule,
    InputTextModule,
    MultiSelectModule,
    ReactiveFormsModule,
    SelectModule,
  ],
})
export class FilmDialogComponent {
  private readonly api = inject(FilmApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly dialog = injectCatalogForm<FilmDialogData>();
  private readonly item = this.dialog.data.item;
  readonly options = {
    genres,
    releaseTypes,
    distributors: this.dialog.data.distributors,
    groups: this.dialog.data.groups,
  };
  readonly deleteFilm = this.fb.control(false);
  readonly releases = this.fb.array((this.item?.releases ?? []).map((release) => releaseForm(this.fb, release)));
  readonly removed: { index: number; control: ReturnType<typeof releaseForm>; id: string }[] = [];
  readonly form = this.fb.group({
    title: [this.item?.title ?? '', Validators.required],
    originalTitle: this.fb.control(this.item?.originalTitle),
    year: this.fb.control<number | null>(this.item?.year ?? null, Validators.required),
    genres: this.fb.control(this.item?.genres ?? []),
    imdb: this.fb.control(this.item?.imdb),
    group: this.fb.control(this.item?.group),
    releases: this.releases,
  });

  addRelease() {
    this.deleteFilm.reset();
    this.releases.push(releaseForm(this.fb));
  }

  deleteRelease(index: number) {
    const control = this.releases.at(index);
    const id = control.controls._id.value;
    if (id) this.removed.push({ index, control, id });
    this.releases.removeAt(index);
    this.dialog.error.set('');
  }

  undoRemoval() {
    const removed = this.removed.pop();
    if (removed) this.releases.insert(removed.index, removed.control);
    this.deleteFilm.reset();
    this.dialog.error.set('');
  }

  onSave() {
    if (this.dialog.saving()) return;
    const item = this.item;
    if (item && this.removed.length && !this.releases.length && this.deleteFilm.value) {
      this.dialog.save(
        this.api.delete(
          item._id,
          item.releases.map((release) => release._id)
        )
      );
      return;
    }
    const input = filmPayload(this.form.getRawValue());
    if (!input || this.form.invalid) {
      this.form.markAllAsTouched();
      this.dialog.error.set('Uzupełnij tytuł, rok filmu i daty premier.');
      return;
    }
    this.dialog.save(
      item
        ? this.api.update(item._id, { ...input, deletedReleaseIds: this.removed.map((row) => row.id) })
        : this.api.create(input)
    );
  }
}
