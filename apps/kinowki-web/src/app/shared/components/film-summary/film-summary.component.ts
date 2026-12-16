import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { FilmSummaryDto } from '@kinowki/shared';
import { GenreNamePipe } from '../../pipes/genre-name';
import { ImdbPipe } from '../../pipes/imdb';

@Component({
  selector: 'app-film-summary',
  styleUrl: './film-summary.component.sass',
  host: { '[class.passport]': "layout() === 'passport'" },
  template: `
    @let movie = film();
    <div class="dates">
      <ng-content />
      @if (movie) {
        <span class="year" title="Rok produkcji">{{ movie.year }}</span>
      }
    </div>
    <div class="film-info">
      @if (info(); as label) {
        <div class="release-info">{{ label }}</div>
      }
      @if (movie) {
        <a class="film-link" [routerLink]="['/film', movie._id]">
          <b>{{ movie.title }}</b>
        </a>
        @if (movie.originalTitle && (layout() === 'row' || movie.originalTitle !== movie.title)) {
          <div class="original">{{ movie.originalTitle }}</div>
        }
        <div class="attributes">
          @if (movie.imdb) {
            <a [href]="movie.imdb | imdb" target="_blank" rel="noopener">
              <img src="imdb.svg" alt="IMDb" />
            </a>
          }
          @for (genre of movie.genres; track genre) {
            <span>{{ genre | genreName }}</span>
          }
        </div>
      } @else {
        Brak filmu
      }
    </div>
  `,
  imports: [GenreNamePipe, ImdbPipe, RouterLink],
})
export class FilmSummaryComponent {
  readonly film = input.required<FilmSummaryDto | null>();
  readonly layout = input<'row' | 'passport'>('row');
  readonly info = input<string>();
}
