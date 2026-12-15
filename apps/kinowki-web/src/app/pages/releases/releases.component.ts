import { formatDate } from '@angular/common';
import { Component, linkedSignal, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { form, FormField } from '@angular/forms/signals';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { SelectModule } from '@openng/optimus-ui/select';
import { SelectButtonModule } from '@openng/optimus-ui/selectbutton';
import { TableModule } from '@openng/optimus-ui/table';
import { map } from 'rxjs';

import { type ReleaseWithFlyersDto, months } from '@kinowki/shared';
import { ReleaseApiService } from '../../core/api';
import { trackById, ListErrorComponent, listState } from '../../shared/list';
import { FilmSummaryComponent } from '../../shared/components/film-summary/film-summary.component';
import { ReleaseFlyersComponent } from '../../shared/components/flyer-tile/release-flyers.component';
import { ProbabilityBadgeComponent } from '../../shared/components/probability-badge';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';
import { OptimusFieldDirective } from '../../shared/directives/optimus-field.directive';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { CatalogDeleteService } from '../../shared/dialogs/catalog-delete.service';
import { updateRelease } from '../../shared/utils/flyer-updates';
import { years } from '../../shared/utils/calendar-years';
import { adjacentMonth, readMonth } from './calendar';

interface ReleaseRow extends ReleaseWithFlyersDto {
  info: string;
}

const releaseLabels: Partial<Record<number, string>> = { 3: 'wideo', 4: 'wznowienie', 6: 'wycofana' };

function releaseRow(release: ReleaseWithFlyersDto): ReleaseRow {
  const note = release.note || releaseLabels[release.releaseType];
  const info = [...release.distributors.map((distributor) => distributor.name), note].filter(Boolean).join(' • ');
  return { ...release, info };
}

@Component({
  selector: 'app-releases',
  templateUrl: './releases.component.html',
  styleUrl: './releases.component.sass',
  imports: [
    ButtonModule,
    ConfirmDialogModule,
    FilmSummaryComponent,
    ReleaseFlyersComponent,
    FormField,
    ListErrorComponent,
    OptimusFieldDirective,
    ProbabilityBadgeComponent,
    ReleaseDatePipe,
    SelectButtonModule,
    SelectModule,
    TableModule,
    VisibleToDirective,
  ],
  providers: [ConfirmationService, CatalogDeleteService],
})
export class ReleasesComponent {
  private readonly api = inject(ReleaseApiService);
  private readonly deletion = inject(CatalogDeleteService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly trackById = trackById;
  readonly options = { years, months };
  readonly today = formatDate(new Date(), 'yyyy-MM-dd', 'pl');
  readonly calendar = toSignal(this.route.queryParamMap.pipe(map((params) => readMonth(params))), {
    requireSync: true,
  });
  readonly selection = form(linkedSignal(this.calendar));
  readonly releases = listState(
    () => this.api.getAll(this.calendar()).pipe(map((page) => ({ ...page, data: page.data.map(releaseRow) }))),
    updateRelease
  );

  move(direction: 1 | -1) {
    const next = adjacentMonth(this.calendar(), direction);
    if (next !== this.calendar()) this.select(next.year, next.month);
  }

  select(year: number, month: number) {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { r: year, m: month } });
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
