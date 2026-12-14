import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { filter, map, switchMap } from 'rxjs';
import { TagModule } from '@openng/optimus-ui/tag';

import { updateFilm } from '../../utils/flyer-updates';
import type { FilmWithReleasesDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { FilmGroupService } from '../../services';
import { GenreNamePipe, notEmpty, ImdbPipe, BigFlyerComponent, DistributorBadgeComponent } from '../../utils';

@UntilDestroy()
@Component({
  selector: 'app-film',
  templateUrl: './film.component.html',
  styleUrl: './film.component.sass',
  imports: [GenreNamePipe, TagModule, ImdbPipe, BigFlyerComponent, DistributorBadgeComponent],
})
export class FilmComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly filmGroupService = inject(FilmGroupService);

  films = signal<FilmWithReleasesDto[]>([]);

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        filter(notEmpty),
        switchMap((id) => this.filmGroupService.getGroupByFilm(id)),
        untilDestroyed(this)
      )
      .subscribe((res) => this.films.set(res.data.films));
  }

  saved(change: SavedFlyerStatusDto) {
    this.films.update((films) => films.map((film) => updateFilm(film, change)));
  }
}
