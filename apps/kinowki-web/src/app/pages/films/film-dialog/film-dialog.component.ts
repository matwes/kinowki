import { Component, computed, DestroyRef, inject, signal, type Signal } from '@angular/core';
import { applyEach, form, FormField, FormRoot, pattern, required } from '@angular/forms/signals';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CheckboxModule } from '@openng/optimus-ui/checkbox';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputNumberModule } from '@openng/optimus-ui/inputnumber';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MultiSelectModule } from '@openng/optimus-ui/multiselect';
import { SelectModule } from '@openng/optimus-ui/select';

import { type DistributorDto, type FilmGroupDto, type FilmEditDto, genres } from '@kinowki/shared';
import { FilmApiService, FilmGroupApiService } from '../../../core/api';
import { openNameDialog } from '../../../shared/dialogs/name-dialog.component';
import { fieldClasses } from '../../../shared/dialogs/field-classes';
import { injectCatalogForm } from '../../../shared/dialogs/catalog-dialog';
import { CatalogDialogActionsComponent } from '../../../shared/dialogs/catalog-dialog-actions.component';
import { optionalValue } from '../../../shared/utils/optional-value';
import { OptimusFieldDirective } from '../../../shared/directives/optimus-field.directive';
import { filmId, filmSearchLinks, filmSites, type FilmSite } from './film-links';
import { filmPayload, releaseValue, type ReleaseEditorValue } from './film-payload';
import { openDistributorDialog } from '../../distributors/distributor-dialog.component';
import { FilmReleaseComponent } from './film-release.component';

interface FilmDialogData {
  item?: FilmEditDto;
  distributors: Signal<DistributorDto[]>;
  groups: Signal<FilmGroupDto[]>;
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
  private readonly dialogs = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(FilmApiService);
  private readonly groups = inject(FilmGroupApiService);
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
    imdb: this.item?.imdb?.toString() ?? '',
    filmweb: this.item?.filmweb?.toString() ?? '',
    group: this.item?.group ?? null,
    releases: (this.item?.releases ?? []).map(releaseValue),
  });
  readonly sites = filmSites;
  readonly searchLinks = computed(() => {
    const { title, originalTitle, year } = this.value();
    return filmSearchLinks(title, originalTitle, year);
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

  pasteFilmLink(event: ClipboardEvent, site: FilmSite) {
    const text = event.clipboardData?.getData('text/plain');
    if (!text) return;
    const id = filmId(site, text);
    if (!id) return;
    event.preventDefault();
    this.form[site]().value.set(String(id));
    this.form[site]().markAsDirty();
  }

  addGroup() {
    openNameDialog(this.dialogs, this.groups, 'grupę filmową')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ data }) => this.form.group().value.set(data._id));
  }

  addDistributor(index: number) {
    const selection = this.form.releases[index].distributors().value;
    openDistributorDialog(this.dialogs)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ data }) => selection.update((current) => [...(current ?? []), data._id]));
  }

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
      return this.dialog.save(this.api.delete(item));
    }
    const ids = { imdb: filmId('imdb', value.imdb), filmweb: filmId('filmweb', value.filmweb) };
    for (const { key, label } of filmSites) {
      if (value[key].trim() && !ids[key]) {
        this.dialog.error.set('W polu ' + label + ' podaj numer filmu lub wklej link do filmu.');
        return;
      }
    }
    const input = filmPayload(
      {
        ...value,
        originalTitle: optionalValue(value.originalTitle.trim(), item?.originalTitle),
        imdb: optionalValue(ids.imdb, item?.imdb),
        filmweb: optionalValue(ids.filmweb, item?.filmweb),
        group: optionalValue(value.group, item?.group),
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
            revision: item.revision,
            deletedReleaseIds: this.removed().map((row) => row.id),
          })
        : this.api.create(input)
    );
  }
}
