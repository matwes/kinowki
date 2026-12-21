import { I18nPluralPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { map } from 'rxjs';

import { type SavedFlyerStatusDto, UserFlyerStatus } from '@kinowki/shared';
import { FilmGroupApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { FilmAttributesComponent } from '../../shared/components/film-summary/film-attributes.component';
import { FilmSummaryComponent } from '../../shared/components/film-summary/film-summary.component';
import { ReleaseFlyersComponent } from '../../shared/components/flyer-tile/release-flyers.component';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { ListErrorComponent } from '../../shared/list';
import { applyFlyerUpdate, updateFilm } from '../../shared/utils/flyer-updates';
import { FlyerDialogService } from '../flyers/flyer-dialog';
import { EditFilmComponent, FilmDialogService } from '../films/film-dialog';

@Component({
  providers: [DialogService, FlyerDialogService, FilmDialogService],
  selector: 'app-film',
  templateUrl: './film.component.html',
  styleUrl: './film.component.sass',
  imports: [
    EditFilmComponent,
    FilmAttributesComponent,
    FilmSummaryComponent,
    I18nPluralPipe,
    ListErrorComponent,
    ReleaseFlyersComponent,
    VisibleToDirective,
  ],
})
export class FilmComponent {
  private readonly api = inject(FilmGroupApiService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  readonly filmLabels = { one: '# film', few: '# filmy', other: '# filmów' };
  readonly releaseLabels = { one: '# premiera', few: '# premiery', other: '# premier' };
  readonly flyerLabels = { one: '# ulotka', few: '# ulotki', other: '# ulotek' };

  private readonly userId = inject(SessionService).userId;
  readonly group = rxResource({
    params: () => ({ id: this.params().get('id') ?? '', user: this.userId() }),
    stream: ({ params }) => this.api.getGroupByFilm(params.id).pipe(map(({ data }) => data)),
  });
  readonly error = computed(() => (this.group.error() ? apiErrorMessage(this.group.error()) : null));

  constructor() {
    inject(FlyerDialogService).onSaved(() => this.group.reload());
  }

  saved(change: SavedFlyerStatusDto) {
    if (!this.group.hasValue()) return;
    const data = this.group.value();
    this.group.set({ ...data, films: applyFlyerUpdate(data.films, change, updateFilm) });
  }

  readonly filmography = computed(() => {
    if (!this.group.hasValue()) return null;
    const { films, group } = this.group.value();
    if (!films.length) return null;
    const single = films.length === 1 ? films[0] : null;
    const firstYear = films[0].year;
    const lastYear = films[films.length - 1].year;
    const years = firstYear === lastYear ? String(firstYear) : `${firstYear} – ${lastYear}`;

    // A flyer can be linked to more than one release, even across films.
    const seen = new Set<string>();
    let owned = 0;
    let releases = 0;
    for (const film of films) {
      releases += film.releases.length;
      for (const release of film.releases) {
        for (const flyer of release.flyers) {
          if (seen.has(flyer._id)) continue;
          seen.add(flyer._id);
          const status = flyer.userFlyer?.status;
          if (status === UserFlyerStatus.HAVE || status === UserFlyerStatus.TRADE) owned++;
        }
      }
    }
    return { films, single, years, title: single?.title ?? group.name, releases, flyers: seen.size, owned };
  });
}
