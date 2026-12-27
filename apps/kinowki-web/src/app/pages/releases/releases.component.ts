import { DatePipe, I18nPluralPipe } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { form } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { SelectModule } from '@openng/optimus-ui/select';
import { map } from 'rxjs';

import { type ReleaseWithFlyersDto, months } from '@kinowki/shared';
import { ReleaseApiService } from '../../core/api';
import { FlyerFilterComponent } from '../../shared/list/flyer-filter.component';
import { ListErrorComponent, listState, ScrollHeaderDirective } from '../../shared/list';
import { FilmSummaryComponent } from '../../shared/components/film-summary/film-summary.component';
import { ReleaseFlyersComponent } from '../../shared/components/flyer-tile/release-flyers.component';
import { readFlyerFilter } from '../../shared/list/flyer-filter';
import { flyerLabels, releaseLabels } from '../../shared/utils/catalog-labels';
import { OptimusFieldDirective } from '../../shared/directives/optimus-field.directive';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { updateRelease } from '../../shared/utils/flyer-updates';
import { years } from '../../shared/utils/calendar-years';
import { FlyerDialogService } from '../flyers/flyer-dialog';
import { EditFilmComponent, FilmDialogService } from '../films/film-dialog';
import { adjacentMonth, groupReleases, readMonth } from './calendar';

@Component({
  selector: 'app-releases',
  templateUrl: './releases.component.html',
  styleUrl: './releases.component.sass',
  imports: [
    EditFilmComponent,
    ScrollHeaderDirective,
    ButtonModule,
    ConfirmDialogModule,
    FilmSummaryComponent,
    ReleaseFlyersComponent,
    ListErrorComponent,
    OptimusFieldDirective,
    DatePipe,
    I18nPluralPipe,
    FlyerFilterComponent,
    SelectModule,
    VisibleToDirective,
  ],
  providers: [FlyerDialogService, ConfirmationService, DialogService, CatalogDeleteService, FilmDialogService],
})
export class ReleasesComponent {
  private readonly api = inject(ReleaseApiService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly injector = inject(Injector);
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  readonly options = { years, months };
  readonly flyerLabels = flyerLabels;
  readonly releaseLabels = releaseLabels;
  readonly calendar = toSignal(this.route.queryParamMap.pipe(map((params) => readMonth(params))), {
    requireSync: true,
    equal: (a, b) => a.year === b.year && a.month === b.month,
  });
  readonly withFlyers = toSignal(this.route.queryParamMap.pipe(map(readFlyerFilter)), { requireSync: true });
  readonly selection = form(linkedSignal(this.calendar));
  readonly releases = listState(() => this.api.getAll(this.calendar()), updateRelease);
  readonly schedule = computed(() => groupReleases(this.releases.state().data, this.calendar(), this.withFlyers()));
  readonly collapsed = linkedSignal(() => {
    this.calendar();
    this.withFlyers();
    return new Set<string>();
  });

  constructor() {
    inject(FlyerDialogService).onSaved(this.releases.reload);
    effect(() => {
      this.calendar();
      this.withFlyers();
      this.viewport().nativeElement.scrollTop = 0;
    });
  }

  toggleWeek(range: string, section?: HTMLElement) {
    const next = new Set(this.collapsed());
    if (!next.delete(range)) {
      next.add(range);
      if (section && section.getBoundingClientRect().top < this.viewport().nativeElement.getBoundingClientRect().top) {
        section.scrollIntoView({ block: 'start' });
      }
    }
    this.collapsed.set(next);
  }

  jumpToWeek(range: string) {
    if (this.collapsed().has(range)) this.toggleWeek(range);
    afterNextRender(
      () => {
        const section = this.viewport().nativeElement.querySelector<HTMLElement>('#week-' + range);
        section?.querySelector('button')?.focus({ preventScroll: true });
        section?.scrollIntoView({ block: 'start' });
      },
      { injector: this.injector }
    );
  }

  filter(checked: boolean) {
    const { year, month } = this.calendar();
    this.select(year, month, checked);
  }

  move(direction: 1 | -1) {
    const next = adjacentMonth(this.calendar(), direction);
    if (next !== this.calendar()) this.select(next.year, next.month);
  }

  select(year: number, month: number, checked = this.withFlyers()) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { r: year, m: month, ulotki: checked ? '1' : '0' },
    });
  }

  deleteRelease(item: ReleaseWithFlyersDto) {
    this.deletion.confirm({
      header: 'Usuń premierę',
      message: `Czy na pewno chcesz usunąć premierę „${item.date}”?`,
      success: `Usunięto premierę „${item.date}”`,
      request: this.api.delete(item),
      onDeleted: this.releases.reload,
    });
  }
}
