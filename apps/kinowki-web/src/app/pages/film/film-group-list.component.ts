import { Component, input, output } from '@angular/core';
import type { FilmWithReleasesDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { FilmSummaryComponent } from '../../shared/components/film-summary/film-summary.component';
import { ReleaseFlyersComponent } from '../../shared/components/flyer-tile/release-flyers.component';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { EditFilmComponent } from '../films/film-dialog';

@Component({
  selector: 'app-film-group-list',
  imports: [EditFilmComponent, FilmSummaryComponent, ReleaseFlyersComponent, VisibleToDirective],
  styleUrl: './film-group-list.component.sass',
  template: `
    @for (movie of films(); track movie._id) {
      <section class="film-row" [attr.aria-label]="movie.title">
        <div class="intro">
          <app-film-summary layout="filmography" [film]="movie" (showGallery)="selectFilm.emit(movie._id)" />
          <button type="button" [attr.aria-label]="'Galeria · ' + movie.title" (click)="selectFilm.emit(movie._id)">
            <i class="pi pi-th-large" aria-hidden="true"></i>
          </button>
        </div>
        <div class="releases" role="group" aria-label="Premiery">
          @for (release of movie.releases; track release._id) {
            <app-release-flyers details="film" [release]="release" (statusChanged)="statusChanged.emit($event)" />
          } @empty {
            <span class="empty">Brak premier</span>
          }
        </div>
        @if (films().length > 1) {
          <app-edit-film class="admin" *appVisibleTo="'admin'" [film]="movie" (saved)="edited.emit()" />
        }
      </section>
    }
  `,
})
export class FilmGroupListComponent {
  readonly films = input.required<FilmWithReleasesDto[]>();
  readonly selectFilm = output<string>();
  readonly edited = output<void>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
}
