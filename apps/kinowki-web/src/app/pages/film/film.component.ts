import { I18nPluralPipe } from '@angular/common';
import { Component, computed, ElementRef, inject, linkedSignal, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { map } from 'rxjs';

import { type SavedFlyerStatusDto, UserFlyerStatus } from '@kinowki/shared';
import { FilmGroupApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { DistributorBadgeComponent } from '../../shared/components/distributor-badge';
import { FilmAttributesComponent } from '../../shared/components/film-summary/film-attributes.component';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { ListErrorComponent } from '../../shared/list';
import { flyerLabels, releaseLabels } from '../../shared/utils/catalog-labels';
import { applyFlyerUpdate, updateFilm } from '../../shared/utils/flyer-updates';
import { readPreference, savePreference } from '../../shared/utils/preferences';
import { EditFilmComponent, FilmDialogService } from '../films/film-dialog';
import { FlyerDialogService } from '../flyers/flyer-dialog';
import { filmEditions, type ScanSide } from './film-gallery';
import { FilmGroupListComponent } from './film-group-list.component';
import { FilmPickerComponent } from './film-picker.component';
import { GalleryFlyerComponent } from './gallery-flyer.component';

type FilmView = 'list' | 'gallery';

@Component({
  providers: [DialogService, FlyerDialogService, FilmDialogService],
  selector: 'app-film',
  templateUrl: './film.component.html',
  styleUrl: './film.component.sass',
  imports: [
    DistributorBadgeComponent,
    EditFilmComponent,
    FilmAttributesComponent,
    FilmGroupListComponent,
    FilmPickerComponent,
    GalleryFlyerComponent,
    I18nPluralPipe,
    ListErrorComponent,
    VisibleToDirective,
  ],
})
export class FilmComponent {
  private readonly api = inject(FilmGroupApiService);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  readonly filmLabels = { one: '# film', few: '# filmy', other: '# filmów' };
  readonly releaseLabels = releaseLabels;
  readonly flyerLabels = flyerLabels;

  private readonly userId = inject(SessionService).userId;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly preference = computed(() => 'film-group-view:' + (this.userId() ?? 'guest'));
  private readonly selectedId = linkedSignal(() => this.params().get('id'));
  readonly view = linkedSignal<FilmView>(() => (readPreference(this.preference()) === 'list' ? 'list' : 'gallery'));
  readonly side = signal<ScanSide>('both');
  readonly sides = [
    { value: 'front', label: 'Awers' },
    { value: 'back', label: 'Rewers' },
    { value: 'both', label: 'Obie strony' },
  ] as const;

  readonly group = rxResource({
    params: () => ({ id: this.params().get('id') ?? '', user: this.userId() }),
    stream: ({ params }) => this.api.getGroupByFilm(params.id).pipe(map(({ data }) => data)),
  });
  readonly error = computed(() => (this.group.error() ? apiErrorMessage(this.group.error()) : null));

  constructor() {
    inject(FlyerDialogService).onSaved(() => this.group.reload());
  }

  changeView(view: FilmView) {
    if (this.view() !== view) {
      this.view.set(view);
      savePreference(this.preference(), view);
    }
    this.host.nativeElement.scrollTop = 0;
  }

  selectFilm(id: string) {
    this.selectedId.set(id);
    this.changeView('gallery');
  }

  saved(change: SavedFlyerStatusDto) {
    if (!this.group.hasValue()) return;
    const data = this.group.value();
    const films = applyFlyerUpdate(data.films, change, updateFilm);
    if (films !== data.films) this.group.set({ ...data, films });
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

  readonly selectedIndex = computed(() => {
    const films = this.filmography()?.films ?? [];
    return Math.max(
      0,
      films.findIndex((movie) => movie._id === this.selectedId())
    );
  });
  readonly selected = computed(() => this.filmography()?.films[this.selectedIndex()]);
  readonly editions = computed(() => filmEditions(this.selected()?.releases ?? []));
  readonly emptyReleases = computed(() => this.selected()?.releases.filter((release) => !release.flyers.length) ?? []);
}
