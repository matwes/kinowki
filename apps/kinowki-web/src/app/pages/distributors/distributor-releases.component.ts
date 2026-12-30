import { DatePipe, I18nPluralPipe } from '@angular/common';
import {
  Component,
  computed,
  inject,
  input,
  output,
  effect,
  viewChild,
  ElementRef,
  linkedSignal,
  untracked,
} from '@angular/core';
import { form } from '@angular/forms/signals';
import { PaginatorModule } from '@openng/optimus-ui/paginator';
import { SelectModule } from '@openng/optimus-ui/select';
import { of, tap } from 'rxjs';

import type {
  DistributorLinkDto,
  DistributorReleaseStatsDto,
  ReleaseQueryDto,
  ReleaseWithFlyersDto,
} from '@kinowki/shared';
import { ReleaseApiService } from '../../core/api';
import { DistributorLogoComponent } from '../../shared/components/distributor-logo.component';
import { FilmSummaryComponent } from '../../shared/components/film-summary/film-summary.component';
import { ReleaseFlyersComponent } from '../../shared/components/flyer-tile/release-flyers.component';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { DistributorBadgeComponent } from '../../shared/components/distributor-badge';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';
import { FlyerFilterComponent } from '../../shared/list/flyer-filter.component';
import { OptimusFieldDirective } from '../../shared/directives/optimus-field.directive';
import { releaseLabels, flyerLabels } from '../../shared/utils/catalog-labels';
import { ListErrorComponent, pagedList } from '../../shared/list';
import { updateRelease } from '../../shared/utils/flyer-updates';
import { FlyerDialogService } from '../flyers/flyer-dialog';
import { EditFilmComponent } from '../films/film-dialog';

@Component({
  providers: [FlyerDialogService],
  selector: 'app-distributor-releases',
  templateUrl: './distributor-releases.component.html',
  styleUrl: './distributor-releases.component.sass',
  imports: [
    EditFilmComponent,
    VisibleToDirective,
    DistributorLogoComponent,
    FilmSummaryComponent,
    ReleaseFlyersComponent,
    ListErrorComponent,
    DatePipe,
    I18nPluralPipe,
    ReleaseDatePipe,
    DistributorBadgeComponent,
    FlyerFilterComponent,
    OptimusFieldDirective,
    SelectModule,
    PaginatorModule,
  ],
})
export class DistributorReleasesComponent {
  private readonly releases = inject(ReleaseApiService);

  readonly query = input.required<ReleaseQueryDto>();
  readonly selected = input<DistributorLinkDto>();

  readonly catalogChanged = output<void>();
  readonly back = output<void>();
  readonly changePage = output<{ first: number; replaceUrl?: boolean }>();

  readonly filterChange = output<Pick<ReleaseQueryDto, 'year' | 'withFlyers'>>();
  readonly releaseLabels = releaseLabels;
  readonly flyerLabels = flyerLabels;
  readonly yearField = form(linkedSignal(() => this.query().year ?? 0));
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private readonly selectedId = computed(() => this.query().distributor);
  private readonly stats = linkedSignal<DistributorReleaseStatsDto | undefined>(() => {
    this.selectedId();
    return undefined;
  });
  readonly collapsed = linkedSignal(() => {
    this.query();
    return new Set<number>();
  });
  readonly page = pagedList(
    this.query,
    (query) => {
      if (!query.distributor) return of({ data: [], totalRecords: 0 });
      // Year totals cover the entire distributor, independent of filters or pagination.
      const params: ReleaseQueryDto = untracked(this.stats) ? { ...query, omitStats: '1' } : query;
      return this.releases.getPage(params).pipe(
        tap(({ stats }) => {
          if (stats) this.stats.set(stats);
        })
      );
    },
    (first, replaceUrl) => this.changePage.emit({ first, replaceUrl }),
    updateRelease
  );
  readonly distributor = computed(() => {
    const id = this.query().distributor;
    return (
      this.selected() ??
      this.stats()?.distributor ??
      this.page.state().data[0]?.distributors.find((item) => item._id === id)
    );
  });

  readonly yearOptions = computed(() => {
    const years = new Set(this.stats()?.years.map((item) => item.year));
    const selected = this.query().year;
    if (selected) years.add(selected);
    return [
      { label: 'Wszystkie lata', value: 0 },
      ...Array.from(years, (year) => ({ label: String(year), value: year })),
    ];
  });

  readonly flyerCount = computed(() => {
    const year = this.query().year;
    return this.stats()?.years.reduce((sum, item) => (!year || item.year === year ? sum + item.flyers : sum), 0);
  });

  readonly groups = computed(() => {
    const years = new Map<number, ReleaseWithFlyersDto[]>();
    for (const release of this.page.state().data) {
      const year = Number(release.date.slice(0, 4));
      const rows = years.get(year);
      if (rows) rows.push(release);
      else years.set(year, [release]);
    }
    return Array.from(years, ([year, rows]) => {
      const stats = this.stats()?.years.find((item) => item.year === year);
      return {
        year,
        rows,
        releases: stats ? (this.query().withFlyers ? stats.withFlyers : stats.releases) : rows.length,
        flyers: stats?.flyers ?? rows.reduce((sum, row) => sum + row.flyers.length, 0),
      };
    });
  });

  toggleYear(year: number, section: HTMLElement) {
    const collapsed = new Set(this.collapsed());
    if (!collapsed.delete(year)) {
      collapsed.add(year);
      const viewport = this.viewport().nativeElement;
      const offset = section.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
      if (offset < 0) viewport.scrollTop += offset;
    }
    this.collapsed.set(collapsed);
  }

  constructor() {
    effect(() => {
      this.query();
      this.viewport().nativeElement.scrollTop = 0;
    });
    inject(FlyerDialogService).onSaved(() => this.refresh());
  }

  refresh() {
    this.stats.set(undefined);
    this.page.reload();
    this.catalogChanged.emit();
  }
}
