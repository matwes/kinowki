import { Component, computed, input } from '@angular/core';

import { genreMap, type FilmSummaryDto } from '@kinowki/shared';

@Component({
  selector: 'app-film-attributes',
  styleUrl: './film-attributes.component.sass',
  template: `
    @let movie = film();
    @if (imdbUrl(); as url) {
      <a [href]="url" target="_blank" rel="noopener">
        <img src="imdb.svg" alt="IMDb" />
      </a>
    }
    @if (movie.filmweb) {
      <a
        href="https://www.filmweb.pl/entityLink/film/{{ movie.filmweb }}"
        title="Filmweb"
        target="_blank"
        rel="noopener">
        <img class="filmweb" src="filmweb.svg" alt="Filmweb" />
      </a>
    }
    @for (genre of movie.genres; track genre) {
      <span>{{ genres[genre] ?? 'nieznany' }}</span>
    }
  `,
})
export class FilmAttributesComponent {
  readonly film = input.required<Pick<FilmSummaryDto, 'imdb' | 'filmweb' | 'genres'>>();
  protected readonly genres = genreMap;
  protected readonly imdbUrl = computed(() => {
    const id = this.film().imdb;
    return id ? 'https://www.imdb.com/title/tt' + String(id).padStart(7, '0') : null;
  });
}
