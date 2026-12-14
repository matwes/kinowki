import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { IftaLabelModule } from 'primeng/iftalabel';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { finalize, type Observable } from 'rxjs';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';

import {
  SaveFilmDto,
  DistributorDto,
  FilmWithReleasesDto,
  FilmGroupDto,
  genreMap,
  genres,
  releaseTypes,
} from '@kinowki/shared';
import { FilmService } from '../../../services';
import { catalogError } from '../../../utils/catalog-error';
import { letters } from '../letters';

type ReleaseForm = FormGroup<{
  _id: FormControl<string | undefined>;
  date: FormControl<Date | null>;
  noDay: FormControl<boolean>;
  distributors: FormControl<string[]>;
  releaseType: FormControl<number>;
  note: FormControl<string | undefined>;
}>;

@Component({
  selector: 'app-film-dialog',
  templateUrl: './film-dialog.component.html',
  styleUrl: './film-dialog.component.sass',
  imports: [
    ButtonModule,
    CheckboxModule,
    CommonModule,
    DatePickerModule,
    IftaLabelModule,
    InputNumberModule,
    InputTextModule,
    MultiSelectModule,
    ReactiveFormsModule,
    SelectModule,
  ],
})
export class FilmDialogComponent implements OnInit {
  private readonly filmService = inject(FilmService);
  private readonly destroyRef = inject(DestroyRef);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly deleteFilm = new FormControl(false, { nonNullable: true });
  private readonly ref = inject(DynamicDialogRef);
  private readonly config: DynamicDialogConfig<{
    item?: FilmWithReleasesDto;
    distributors: DistributorDto[];
    filmGroups: FilmGroupDto[];
  }> = inject(DynamicDialogConfig);
  private readonly fb = inject(NonNullableFormBuilder);

  options: {
    genres: { value: number; label: string }[];
    releaseTypes: { value: number; label: string }[];
    distributors: DistributorDto[];
    groups: FilmGroupDto[];
  } = { genres, releaseTypes, distributors: [], groups: [] };

  form = this.fb.group({
    title: ['', Validators.required],
    originalTitle: undefined as string | undefined,
    year: this.fb.control<number | null>(null, Validators.required),
    genres: [[] as number[]],
    imdb: undefined as number | undefined,
    group: undefined as string | undefined,
    releases: this.fb.array([] as ReleaseForm[]),
  });

  readonly removed: { index: number; control: ReleaseForm; id: string }[] = [];

  get title() {
    return this.form.controls.title;
  }

  get originalTitle() {
    return this.form.controls.originalTitle;
  }

  get year() {
    return this.form.controls.year;
  }

  get genres() {
    return this.form.controls.genres;
  }

  get imdb() {
    return this.form.controls.imdb;
  }

  get group() {
    return this.form.controls.group;
  }

  get releases() {
    return this.form.controls.releases;
  }

  ngOnInit(): void {
    if (this.config.data) {
      this.options.distributors = this.config.data.distributors ?? [];
      this.options.groups = this.config.data.filmGroups ?? [];
      const film = this.config.data.item;

      if (film) {
        this.title.setValue(film.title);
        this.originalTitle.setValue(film.originalTitle);
        this.year.setValue(film.year);
        this.genres.setValue(film.genres);
        this.imdb.setValue(film.imdb);
        this.group.setValue(film.group);

        film.releases.forEach((release) => {
          const date = release.date.endsWith('-00') ? release.date.slice(0, -2) + '01' : release.date;

          this.releases.push(
            this.fb.group({
              _id: this.fb.control<string | undefined>(release._id),
              date: this.fb.control<Date | null>(new Date(date + 'T00:00:00'), Validators.required),
              noDay: [release.date.endsWith('00')],
              distributors: [release.distributors.map((d) => d._id)],
              releaseType: release.releaseType,
              note: release.note,
            })
          );
        });
      }
    }
  }

  addRelease() {
    this.deleteFilm.reset();
    this.releases.push(
      this.fb.group({
        _id: undefined as string | undefined,
        date: this.fb.control<Date | null>(null, Validators.required),
        noDay: [false],
        distributors: [[] as string[]],
        releaseType: 1,
        note: '' as string | undefined,
      })
    );
  }

  deleteRelease(idx: number) {
    const control = this.releases.at(idx);
    const id = control.controls._id.value;
    if (id) this.removed.push({ index: idx, control, id });
    this.releases.removeAt(idx);
    this.error.set('');
  }

  undoRemoval() {
    const removed = this.removed.pop();
    if (removed) this.releases.insert(removed.index, removed.control);
    this.deleteFilm.reset();
    this.error.set('');
  }

  onCancel() {
    this.ref.close();
  }

  onSave() {
    if (this.saving()) return;
    const item = this.config.data?.item;
    if (item && this.removed.length && !this.releases.length && this.deleteFilm.value) {
      this.submit(this.filmService.deleteWithReleases(item));
      return;
    }
    const year = this.year.value;
    if (!this.form.valid || year === null) {
      this.form.markAllAsTouched();
      return;
    }
    const input = this.getFromForm(year);
    this.submit(
      item
        ? this.filmService.update(item._id, {
            ...input,
            _id: item._id,
            deletedReleaseIds: this.removed.map((row) => row.id),
          })
        : this.filmService.create(input)
    );
  }

  private submit(request: Observable<unknown>) {
    this.saving.set(true);
    this.error.set('');
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false))
      )
      .subscribe({
        next: () => this.ref.close(true),
        error: (error: unknown) => this.error.set(catalogError(error)),
      });
  }

  private getFromForm(year: number): SaveFilmDto {
    const title = this.title.value.trim();
    const originalTitle = this.originalTitle.value?.trim();

    return {
      title,
      originalTitle,
      firstLetter: this.computeFirstLetter(title),
      year,
      genres: [...this.genres.value].sort((a, b) => genreMap[a].localeCompare(genreMap[b])),
      imdb: this.imdb.value,
      group: this.group.value,
      releases: this.getReleases(),
    };
  }

  private getReleases() {
    return this.releases.controls
      .map((release) => {
        const date = release.controls.date.value;
        if (!date) throw new Error('Missing release date in a validated film form');
        const yyyy = date.getFullYear();
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        const dd = release.controls.noDay.value ? '00' : String(date.getDate()).padStart(2, '0');
        const dateStr = `${yyyy}-${mm}-${dd}`;

        return {
          _id: release.controls._id.value || undefined,
          date: dateStr,
          distributors: release.controls.distributors.value,
          releaseType: release.controls.releaseType.value,
          note: release.controls.note.value,
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  private computeFirstLetter(title: string): string {
    if (!title) return '#';

    const firstChar = title.trim().charAt(0).toUpperCase();

    if (letters.includes(firstChar)) {
      return firstChar;
    }

    const normalized = firstChar.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (letters.includes(normalized)) {
      return normalized;
    }

    return '#';
  }
}
