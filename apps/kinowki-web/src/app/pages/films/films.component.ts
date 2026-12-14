import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { ConfirmationService, FilterMetadata, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogService } from 'primeng/dynamicdialog';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SelectModule } from 'primeng/select';
import { Table, TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import {
  BehaviorSubject,
  Observable,
  Subject,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  filter,
  forkJoin,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
} from 'rxjs';

import { withFlyerUpdates, updateFilm } from '../../utils/flyer-updates';
import {
  type SavedFlyerStatusDto,
  DistributorDto,
  FilmDto,
  FilmWithReleasesDto,
  FilmGroupDto,
  genres,
} from '@kinowki/shared';
import { CrudService, DistributorService, FilmGroupService, FilmService, ReleaseService } from '../../services';
import {
  DistributorBadgeComponent,
  FlyerComponent,
  GenreNamePipe,
  ImdbPipe,
  ShowIfAdminDirective,
  notEmpty,
} from '../../utils';
import { FilmDialogComponent, type FilmDialogResult } from './film-dialog';
import { letters } from './letters';

@UntilDestroy()
@Component({
  selector: 'app-films',
  templateUrl: './films.component.html',
  styleUrl: './films.component.sass',
  imports: [
    ButtonModule,
    CommonModule,
    ConfirmDialogModule,
    DistributorBadgeComponent,
    FlyerComponent,
    FormsModule,
    GenreNamePipe,
    ImdbPipe,
    InputTextModule,
    MultiSelectModule,
    RouterModule,
    SelectButtonModule,
    SelectModule,
    ShowIfAdminDirective,
    TableModule,
    TagModule,
    ToastModule,
  ],
  providers: [ConfirmationService, DialogService],
})
export class FilmsComponent implements OnInit {
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly dialogService = inject(DialogService);
  private readonly filmService = inject(FilmService);
  private readonly distributorService = inject(DistributorService);
  private readonly filmGroupService = inject(FilmGroupService);
  private readonly releaseService = inject(ReleaseService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  @ViewChild(Table, { static: true }) table!: Table;

  genres = genres;
  letters = ['#', ...letters];
  event?: TableLazyLoadEvent;

  lazyEvent = new Subject<TableLazyLoadEvent>();
  filters$ = new BehaviorSubject<{ [s: string]: FilterMetadata | FilterMetadata[] | undefined } | undefined>({});

  filmLetterSearch: string | undefined;
  filmTitleSearch: string | undefined;
  filmGenreSearch: number[] | undefined;

  readonly saved = new Subject<SavedFlyerStatusDto>();

  data$ = combineLatest([this.lazyEvent, this.filters$]).pipe(
    debounceTime(500),
    map(([lazyEvent, filters]) => ({ ...lazyEvent, filters })),
    switchMap((event) => this.filmService.getAll(event)),
    withFlyerUpdates<FilmWithReleasesDto>(this.saved, updateFilm),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  value$ = this.data$.pipe(map((res) => res.data));
  totalRecords$ = this.data$.pipe(map((res) => res.totalRecords));
  private distributors?: DistributorDto[];
  private filmGroups?: FilmGroupDto[];

  ngOnInit(): void {
    this.route.queryParams
      .pipe(
        untilDestroyed(this),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b))
      )
      .subscribe((params) => {
        const filters: { [s: string]: FilterMetadata | FilterMetadata[] | undefined } = {};

        const letter = params['l'] as string | undefined;
        const title = params['tytul'] as string | undefined;
        const genres = params['gatunek'] as string | undefined;
        const first = +params['p'] || 0;

        if (letter) {
          filters['letter'] = { value: letter[0] };
          this.filmLetterSearch = letter[0];
        } else {
          this.filmLetterSearch = undefined;
        }

        if (title) {
          filters['title'] = { value: title };
          this.filmTitleSearch = title;
        } else {
          this.filmTitleSearch = undefined;
        }

        if (genres) {
          const value = genres
            .split(',')
            .map((genre) => Number(genre))
            .filter((genre) => !isNaN(genre) && this.genres.some((g) => g.value === genre));

          if (value.length) {
            filters['genres'] = { value };
            this.filmGenreSearch = value;
          } else {
            this.filmGenreSearch = undefined;
          }
        } else {
          this.filmGenreSearch = undefined;
        }

        this.filters$.next(filters);

        this.table.first = first;
        this.lazyLoad({ first, rows: 20 });
      });
  }

  lazyLoad(event?: TableLazyLoadEvent) {
    if (event) {
      this.event = event;
    }
    if (this.event) {
      this.updateUrl();
      this.lazyEvent.next(this.event);
    }
  }

  onGenreClear() {
    this.filmGenreSearch = undefined;
    this.filter('genres', []);
  }

  filter(field: string, value: string | number | (string | number)[]) {
    const filters = { ...(this.filters$.value || {}) };
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) {
      delete filters[field];
    } else {
      filters[field] = { value };
    }
    this.filters$.next(filters);

    if (this.event) {
      this.event.first = 0;
      this.table.first = 0;
      this.updateUrl();
      this.lazyEvent.next(this.event);
    }
  }

  private updateUrl() {
    const filters = this.filters$.value;
    const params: Record<string, string | number> = {
      p: this.event?.first || 0,
    };

    if (filters) {
      const letter = filters['letter'];
      const title = filters['title'];
      const genres = filters['genres'];

      if (letter && !Array.isArray(letter) && letter.value) {
        params['l'] = letter.value;
      }
      if (title && !Array.isArray(title) && title.value) {
        params['tytul'] = title.value;
      }
      if (genres && !Array.isArray(genres) && genres.value) {
        params['gatunek'] = genres.value.join(',');
      }
    }

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: '',
    });
  }

  openFilmDialog(item?: FilmWithReleasesDto) {
    const distributors$ = this.getCachedList(
      this.distributors,
      (items) => (this.distributors = items),
      this.distributorService
    );

    const filmGroups$ = this.getCachedList(
      this.filmGroups,
      (items) => (this.filmGroups = items),
      this.filmGroupService
    );

    forkJoin({ distributors: distributors$, filmGroups: filmGroups$ })
      .pipe(
        untilDestroyed(this),
        switchMap(
          ({ distributors, filmGroups }): Observable<FilmDialogResult | undefined> =>
            this.dialogService.open(FilmDialogComponent, {
              data: { item, distributors, filmGroups },
              header: item ? 'Edytuj film' : 'Dodaj film',
              width: '90%',
              closeOnEscape: false,
              modal: true,
            }).onClose
        ),
        filter(notEmpty),
        switchMap(({ releases, ...film }) =>
          (item ? this.filmService.update(item._id, { ...film, _id: item._id }) : this.filmService.create(film)).pipe(
            switchMap(({ data }) => {
              const requests = releases.map(({ _id, ...release }) => {
                const dto = { ...release, film: data._id };
                return _id ? this.releaseService.update(_id, { ...dto, _id }) : this.releaseService.create(dto);
              });
              return requests.length ? forkJoin(requests) : of([]);
            })
          )
        ),
        tap(() => this.lazyLoad())
      )
      .subscribe();
  }

  deleteFilm(item: FilmDto) {
    this.confirmationService.confirm({
      message: `Czy na pewno chcesz usunąć film „${item.title}”?`,
      header: 'Usuń film',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.filmService
          .delete(item._id)
          .pipe(
            untilDestroyed(this),
            tap(() => this.lazyLoad())
          )
          .subscribe(() => {
            this.messageService.add({
              severity: 'success',
              summary: 'Sukces',
              detail: `Usunięto film „${item.title}”`,
              life: 3000,
            });
          });
      },
    });
  }

  private getCachedList<A, B, C>(
    cache: A[] | undefined,
    setCache: (items: A[]) => void,
    service: CrudService<A, B, C>
  ): Observable<A[]> {
    return cache
      ? of(cache)
      : service.getAll().pipe(
          map((res) => res.data),
          tap(setCache),
          shareReplay(1)
        );
  }
}
