import { Component, input, output } from '@angular/core';
import type { FilmWithReleasesDto } from '@kinowki/shared';

@Component({
  selector: 'app-film-picker',
  styleUrl: './film-picker.component.sass',
  template: `
    <nav aria-label="Filmy w serii">
      <div class="caption">Filmy w serii <i class="pi pi-images" title="Liczba ulotek"></i></div>
      @for (entry of films(); track entry._id) {
        <button
          type="button"
          [attr.aria-current]="entry._id === films()[index()]._id"
          [class.dim]="!entry.flyerCount"
          (click)="selectFilm.emit(entry._id)">
          <span>{{ entry.year }}</span>
          <strong>{{ entry.title }}</strong>
          <span class="count">{{ entry.flyerCount }}</span>
        </button>
      }
    </nav>
    <div class="picker">
      <select #picker aria-label="Film w serii" (change)="selectFilm.emit(picker.value)">
        @for (entry of films(); track entry._id) {
          <option [value]="entry._id" [selected]="entry._id === films()[index()]._id">
            {{ entry.year }} · {{ entry.title }} ({{ entry.flyerCount }})
          </option>
        }
      </select>
      <button
        type="button"
        aria-label="Poprzedni film"
        [disabled]="!index()"
        (click)="selectFilm.emit(films()[index() - 1]._id)">
        <i class="pi pi-chevron-left" aria-hidden="true"></i>
      </button>
      <button
        type="button"
        aria-label="Następny film"
        [disabled]="index() === films().length - 1"
        (click)="selectFilm.emit(films()[index() + 1]._id)">
        <i class="pi pi-chevron-right" aria-hidden="true"></i>
      </button>
    </div>
  `,
})
export class FilmPickerComponent {
  readonly films = input.required<FilmWithReleasesDto[]>();
  readonly index = input.required<number>();
  readonly selectFilm = output<string>();
}
