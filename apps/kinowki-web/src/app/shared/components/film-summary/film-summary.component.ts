import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { FilmSummaryDto } from '@kinowki/shared';
import { FilmAttributesComponent } from './film-attributes.component';

@Component({
  selector: 'app-film-summary',
  styleUrl: './film-summary.component.sass',
  host: {
    '[class.row]': "layout() === 'row'",
    '[class.filmography]': "layout() === 'filmography'",
    '[class.passport]': "layout() === 'passport'",
  },
  template: `
    @let movie = film();
    <div class="dates">
      <ng-content />
      @if (movie && !inlineYear()) {
        <span class="year" title="Rok produkcji">{{ movie.year }}</span>
      }
    </div>
    <div class="film-info">
      @if (info(); as label) {
        <div class="release-info">{{ label }}</div>
      }
      @if (movie) {
        <div class="movie">
          @if (layout() === 'filmography') {
            <b>{{ movie.title }}</b>
          } @else {
            <a class="film-link" [routerLink]="['/film', movie._id]" [replaceUrl]="replaceUrl()">
              <b>{{ movie.title }}</b>
            </a>
          }
          @if (layout() !== 'passport') {
            <span class="inline-year" [class.year]="inlineYear()" title="Rok produkcji"> · {{ movie.year }}</span>
          }
        </div>
        @if (movie.originalTitle && (layout() === 'row' || movie.originalTitle !== movie.title)) {
          <div class="original">{{ movie.originalTitle }}</div>
        }
        <app-film-attributes class="attributes" [film]="movie" />
      } @else {
        Brak filmu
      }
    </div>
  `,
  imports: [FilmAttributesComponent, RouterLink],
})
export class FilmSummaryComponent {
  readonly film = input.required<FilmSummaryDto | null>();
  readonly layout = input<'row' | 'passport' | 'filmography'>('row');
  readonly inlineYear = input(false);
  readonly info = input<string>();
  readonly replaceUrl = input(false);
}
