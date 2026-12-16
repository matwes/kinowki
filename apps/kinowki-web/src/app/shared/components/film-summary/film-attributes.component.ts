import { Component, input } from '@angular/core';

import type { FilmSummaryDto } from '@kinowki/shared';
import { GenreNamePipe } from '../../pipes/genre-name';
import { ImdbPipe } from '../../pipes/imdb';

@Component({
  selector: 'app-film-attributes',
  styleUrl: './film-attributes.component.sass',
  template: `
    @let movie = film();
    @if (movie.imdb) {
      <a [href]="movie.imdb | imdb" target="_blank" rel="noopener">
        <img src="imdb.svg" alt="IMDb" />
      </a>
    }
    @for (genre of movie.genres; track genre) {
      <span>{{ genre | genreName }}</span>
    }
  `,
  imports: [GenreNamePipe, ImdbPipe],
})
export class FilmAttributesComponent {
  readonly film = input.required<Pick<FilmSummaryDto, 'imdb' | 'genres'>>();
}
