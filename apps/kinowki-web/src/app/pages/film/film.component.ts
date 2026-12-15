import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TagModule } from '@openng/optimus-ui/tag';
import { map, Subject } from 'rxjs';

import type { FilmWithReleasesDto, SavedFlyerStatusDto } from '@kinowki/shared';

import { FilmGroupApiService } from '../../core/api';
import { ListErrorComponent, listState } from '../../shared/list';
import { GenreNamePipe } from '../../shared/pipes/genre-name';
import { ImdbPipe } from '../../shared/pipes/imdb';
import { BigFlyerComponent } from '../../shared/components/big-flyer';
import { DistributorBadgeComponent } from '../../shared/components/distributor-badge';
import { updateFilm, withFlyerUpdates } from '../../shared/utils/flyer-updates';

@Component({
  selector: 'app-film',
  templateUrl: './film.component.html',
  styleUrl: './film.component.sass',
  imports: [GenreNamePipe, TagModule, ImdbPipe, BigFlyerComponent, DistributorBadgeComponent, ListErrorComponent],
})
export class FilmComponent {
  private readonly api = inject(FilmGroupApiService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  readonly saved = new Subject<SavedFlyerStatusDto>();
  readonly films = listState(() =>
    this.api.getGroupByFilm(this.params().get('id') ?? '').pipe(
      map(({ data }) => ({ data: data.films, totalRecords: data.films.length })),
      withFlyerUpdates<FilmWithReleasesDto>(this.saved, updateFilm)
    )
  );
}
