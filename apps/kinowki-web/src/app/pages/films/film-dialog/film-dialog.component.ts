import { Component, inject, signal } from '@angular/core';
import { applyEach, form, FormField, FormRoot, pattern, required } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CheckboxModule } from '@openng/optimus-ui/checkbox';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputNumberModule } from '@openng/optimus-ui/inputnumber';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MultiSelectModule } from '@openng/optimus-ui/multiselect';
import { SelectModule } from '@openng/optimus-ui/select';

import { type DistributorDto, type FilmGroupDto, type FilmWithReleasesDto, genres } from '@kinowki/shared';
import { FilmApiService } from '../../../core/api';
import { fieldClasses } from '../../../shared/dialogs/field-classes';
import { injectCatalogForm } from '../../../shared/dialogs/catalog-dialog';
import { CatalogDialogActionsComponent } from '../../../shared/dialogs/catalog-dialog-actions.component';
import { OptimusFieldDirective } from '../../../shared/directives/optimus-field.directive';
import { filmPayload, releaseValue, type ReleaseEditorValue } from './film-payload';
import { FilmReleaseComponent } from './film-release.component';

interface FilmDialogData {
  item?: FilmWithReleasesDto;
  distributors: DistributorDto[];
  groups: FilmGroupDto[];
}

const invalidFilm = 'Uzupełnij tytuł, rok filmu i daty premier.';

@Component({
  providers: [fieldClasses],
  selector: 'app-film-dialog',
  templateUrl: './film-dialog.component.html',
  imports: [
    ButtonModule,
    CatalogDialogActionsComponent,
    CheckboxModule,
    FilmReleaseComponent,
    FormField,
    FormRoot,
    IftaLabelModule,
    InputNumberModule,
    InputTextModule,
    MultiSelectModule,
    OptimusFieldDirective,
    SelectModule,
  ],
})
export class FilmDialogComponent {
  private readonly api = inject(FilmApiService);
  readonly dialog = injectCatalogForm<FilmDialogData>();
  private readonly item = this.dialog.data.item;
  readonly genres = genres;
  readonly deleteFilm = form(signal(false));
  readonly removed = signal<{ index: number; release: ReleaseEditorValue; id: string }[]>([]);
  private readonly value = signal({
    title: this.item?.title ?? '',
    originalTitle: this.item?.originalTitle ?? '',
    year: this.item?.year ?? null,
    genres: this.item?.genres ?? [],
    imdb: this.item?.imdb ?? null,
    group: this.item?.group ?? null,
    releases: (this.item?.releases ?? []).map(releaseValue),
  });
  readonly form = form(
    this.value,
    (fields) => {
      const editing = () => !this.deleteFilm().value();
      required(fields.title, { when: editing });
      pattern(fields.title, /\S/, { when: editing });
      required(fields.year, { when: editing });
      applyEach(fields.releases, (release) => required(release.date));
    },
    { submission: { action: () => this.save(), onInvalid: () => this.dialog.error.set(invalidFilm) } }
  );

  addRelease() {
    this.deleteFilm().value.set(false);
    this.form.releases().value.update((rows) => [...rows, releaseValue()]);
  }

  deleteRelease(index: number) {
    const release = this.value().releases[index];
    const id = release._id;
    if (id) this.removed.update((removed) => [...removed, { index, release, id }]);
    this.form.releases().value.update((rows) => rows.filter((_, i) => i !== index));
    this.dialog.error.set('');
  }

  undoRemoval() {
    const last = this.removed().at(-1);
    if (!last) return;
    this.removed.update((removed) => removed.slice(0, -1));
    this.form
      .releases()
      .value.update((rows) => [...rows.slice(0, last.index), last.release, ...rows.slice(last.index)]);
    this.deleteFilm().value.set(false);
    this.dialog.error.set('');
  }

  private async save() {
    const item = this.item;
    const value = this.value();
    if (item && this.removed().length && !value.releases.length && this.deleteFilm().value()) {
      return this.dialog.save(
        this.api.delete(
          item._id,
          item.releases.map((release) => release._id)
        )
      );
    }
    const input = filmPayload(
      {
        ...value,
        originalTitle: value.originalTitle || (item?.originalTitle ? '' : undefined),
        imdb: value.imdb ?? undefined,
        group: value.group ?? undefined,
      },
      item?.releases
    );
    if (!input) {
      this.dialog.error.set(invalidFilm);
      return;
    }
    return this.dialog.save(
      item
        ? this.api.update(item._id, {
            ...input,
            imdb: item.imdb === undefined ? input.imdb : value.imdb,
            deletedReleaseIds: this.removed().map((row) => row.id),
          })
        : this.api.create(input)
    );
  }
}
