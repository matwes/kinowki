import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { FilmSummaryDto } from '@kinowki/shared';
import { FilmAttributesComponent } from './film-attributes.component';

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
  readonly layout = input<'row' | 'passport'>('row');
  readonly info = input<string>();
}
