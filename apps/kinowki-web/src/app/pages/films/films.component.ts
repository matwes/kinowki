import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MultiSelectModule } from '@openng/optimus-ui/multiselect';
import { SelectButtonModule } from '@openng/optimus-ui/selectbutton';
import { SelectModule } from '@openng/optimus-ui/select';
import { TableModule } from '@openng/optimus-ui/table';
import { TagModule } from '@openng/optimus-ui/tag';
import { Subject } from 'rxjs';

import { type FilmWithReleasesDto, type SavedFlyerStatusDto, genres } from '@kinowki/shared';
import { FilmApiService } from '../../core/api';
import { ListErrorComponent, listRoute, pagedList } from '../../shared/list';
import { DistributorBadgeComponent } from '../../shared/components/distributor-badge';
import { FlyerComponent } from '../../shared/components/flyer';
import { GenreNamePipe } from '../../shared/pipes/genre-name';
import { ImdbPipe } from '../../shared/pipes/imdb';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { withFlyerUpdates, updateFilm } from '../../shared/utils/flyer-updates';
import { FilmDialogService } from './film-dialog';
import { filmLetters, readFilmQuery, writeFilmQuery } from './film-query';

@Component({
  selector: 'app-films',
  templateUrl: './films.component.html',
  styleUrl: './films.component.sass',
  imports: [
    ButtonModule,
    ConfirmDialogModule,
    DistributorBadgeComponent,
    FlyerComponent,
    FormsModule,
    GenreNamePipe,
    ImdbPipe,
    InputTextModule,
    ListErrorComponent,
    MultiSelectModule,
    RouterLink,
    SelectButtonModule,
    SelectModule,
    VisibleToDirective,
    TableModule,
    TagModule,
  ],
  providers: [ConfirmationService, DialogService, CatalogDeleteService, FilmDialogService],
})
export class FilmsComponent {
  private readonly films = inject(FilmApiService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly dialog = inject(FilmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly genres = genres;
  readonly letters = filmLetters;
  readonly saved = new Subject<SavedFlyerStatusDto>();
  readonly route = listRoute(readFilmQuery, writeFilmQuery);
  readonly filmsPage = pagedList(
    this.route.query,
    (query) => this.films.getPage(query).pipe(withFlyerUpdates<FilmWithReleasesDto>(this.saved, updateFilm)),
    this.route.page
  );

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
      request: this.films.delete(
        item._id,
        item.releases.map((release) => release._id)
      ),
      onDeleted: this.filmsPage.reload,
    });
  }
}
