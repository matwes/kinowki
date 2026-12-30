import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { MediumFlyerDto } from '@kinowki/shared';

@Component({
  selector: 'app-flyer-title',
  imports: [RouterLink],
  styleUrl: './flyer-title.component.sass',
  template: `
    @if (film(); as movie) {
      <a class="film-link" [routerLink]="['/film', movie._id]" [title]="movie.title">{{ movie.title }}</a>
      <ng-content />
      @if (filmCount() > 1) {
        <button
          type="button"
          title="Pokaż wszystkie filmy w paszporcie ulotki"
          aria-haspopup="dialog"
          [attr.aria-expanded]="expanded()"
          [attr.aria-label]="'Pokaż wszystkie filmy w paszporcie ulotki (' + filmCount() + ')'"
          (click)="showMore.emit($event)">
          +{{ filmCount() - 1 }}
        </button>
      }
    } @else {
      <span>{{ fallback() || 'Brak filmu' }}</span>
    }
  `,
})
export class FlyerTitleComponent {
  readonly film = input.required<MediumFlyerDto['film']>();
  readonly filmCount = input.required<number>();
  readonly fallback = input<string>();
  readonly expanded = input.required<boolean>();
  readonly showMore = output<MouseEvent>();
}
