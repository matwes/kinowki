import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TagModule } from '@openng/optimus-ui/tag';
import { map } from 'rxjs';

import { FilmGroupApiService } from '../../core/api';
import { ListErrorComponent, listState } from '../../shared/list';
import { GenreNamePipe } from '../../shared/pipes/genre-name';
import { ImdbPipe } from '../../shared/pipes/imdb';
import { ReleaseFlyersComponent } from '../../shared/components/flyer-tile/release-flyers.component';
import { DistributorBadgeComponent } from '../../shared/components/distributor-badge';
import { updateFilm } from '../../shared/utils/flyer-updates';

@Component({
  selector: 'app-film',
  templateUrl: './film.component.html',
  styleUrl: './film.component.sass',
  imports: [GenreNamePipe, TagModule, ImdbPipe, ReleaseFlyersComponent, DistributorBadgeComponent, ListErrorComponent],
})
export class FilmComponent {
  private readonly api = inject(FilmGroupApiService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  readonly films = listState(
    () =>
      this.api
        .getGroupByFilm(this.params().get('id') ?? '')
        .pipe(map(({ data }) => ({ data: data.films, totalRecords: data.films.length }))),
    updateFilm
  );
}
