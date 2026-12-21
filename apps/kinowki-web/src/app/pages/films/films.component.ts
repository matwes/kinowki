import { Component, linkedSignal, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { form, FormField } from '@angular/forms/signals';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MultiSelectModule } from '@openng/optimus-ui/multiselect';
import { SelectButtonModule } from '@openng/optimus-ui/selectbutton';
import { SelectModule } from '@openng/optimus-ui/select';
import { TableModule } from '@openng/optimus-ui/table';

import { filmLetters, type FilmQueryDto, type FilmWithReleasesDto, genres } from '@kinowki/shared';
import { FilmApiService } from '../../core/api';
import { trackById, ListErrorComponent, listRoute, pagedList, ScrollHeaderDirective } from '../../shared/list';
import { FilmSummaryComponent } from '../../shared/components/film-summary/film-summary.component';
import { ReleaseFlyersComponent } from '../../shared/components/flyer-tile/release-flyers.component';
import { OptimusFieldDirective } from '../../shared/directives/optimus-field.directive';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { updateFilm } from '../../shared/utils/flyer-updates';
import { FlyerDialogService } from '../flyers/flyer-dialog';
import { FilmDialogService } from './film-dialog';
import { readFilmQuery, writeFilmQuery } from './film-query';

@Component({
  selector: 'app-films',
  templateUrl: './films.component.html',
  styleUrl: './films.component.sass',
  imports: [
    ScrollHeaderDirective,
    ButtonModule,
    ConfirmDialogModule,
    FilmSummaryComponent,
    ReleaseFlyersComponent,
    FormField,
    InputTextModule,
    ListErrorComponent,
    MultiSelectModule,
    OptimusFieldDirective,
    SelectButtonModule,
    SelectModule,
    TableModule,
    VisibleToDirective,
  ],
  providers: [FlyerDialogService, ConfirmationService, DialogService, CatalogDeleteService, FilmDialogService],
})
export class FilmsComponent {
  private readonly films = inject(FilmApiService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly dialog = inject(FilmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackById = trackById;
  readonly genres = genres;
  readonly letters = filmLetters;
  readonly route = listRoute(readFilmQuery, writeFilmQuery);
  readonly filters = form(
    linkedSignal(() => {
      const query = this.route.query();
      return { letter: query.letter ?? null, genres: query.genres ?? null };
    })
  );
  readonly filmsPage = pagedList(
    this.route.query,
    (query: FilmQueryDto) => this.films.getPage(query),
    this.route.page,
    updateFilm
  );

  constructor() {
    inject(FlyerDialogService).onSaved(this.filmsPage.reload);
  }

  openFilmDialog(item?: FilmWithReleasesDto) {
    this.dialog.open(item).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.filmsPage.reload);
  }

  deleteFilm(item: FilmWithReleasesDto) {
    this.deletion.confirm({
      header: 'Usuń film',
      message: item.releases.length
        ? `Czy usunąć film „${item.title}” wraz ze wszystkimi premierami? Liczba premier do usunięcia wynosi ${item.releases.length}.`
        : `Czy usunąć film „${item.title}”?`,
      success: `Usunięto film „${item.title}”`,
      request: this.films.delete(item),
      onDeleted: this.filmsPage.reload,
    });
  }
}
