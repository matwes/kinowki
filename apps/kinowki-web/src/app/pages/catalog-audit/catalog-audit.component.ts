import { Component, computed, DestroyRef, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { form } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { SelectModule } from '@openng/optimus-ui/select';
import { TableModule } from '@openng/optimus-ui/table';
import { of } from 'rxjs';

import { catalogChecks, type CatalogCheck, type CatalogAuditQueryDto, type CatalogIssueDto } from '@kinowki/shared';
import { CatalogAuditApiService, FlyerSizeApiService } from '../../core/api';
import { OptimusFieldDirective } from '../../shared/directives/optimus-field.directive';
import {
  ListErrorComponent,
  listRoute,
  offset,
  pagedList,
  type QueryParams,
  ScrollHeaderDirective,
  trackById,
} from '../../shared/list';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';
import { openDistributorDialog } from '../distributors/distributor-dialog.component';
import { FilmDialogService } from '../films/film-dialog';
import { FlyerDialogService } from '../flyers/flyer-dialog';
import { MiniAuditService } from './mini-audit.service';

const labels: Record<CatalogCheck, string> = {
  scans: 'Ulotki bez skanów',
  hq: 'Ulotki bez skanów HQ',
  size: 'Ulotki bez rozmiaru',
  duplicates: 'Podejrzane duplikaty',
  imdb: 'Filmy bez IMDb',
  filmweb: 'Filmy bez Filmwebu',
  genres: 'Filmy bez gatunków',
  releases: 'Filmy bez premier',
  logo: 'Dystrybutorzy bez logo',
  mini: 'Brak miniatur',
};

function readQuery(params: QueryParams): CatalogAuditQueryDto {
  const check = catalogChecks.find((value) => value === params.get('filtr')) ?? 'scans';
  return { check, first: offset(params.get('p')), rows: 10 };
}

@Component({
  selector: 'app-catalog-audit',
  imports: [
    ButtonModule,
    InputTextModule,
    ListErrorComponent,
    OptimusFieldDirective,
    ReleaseDatePipe,
    ScrollHeaderDirective,
    SelectModule,
    TableModule,
  ],
  providers: [DialogService, FilmDialogService, FlyerDialogService, MiniAuditService],
  templateUrl: './catalog-audit.component.html',
  styleUrl: './catalog-audit.component.sass',
})
export class CatalogAuditComponent {
  private readonly api = inject(CatalogAuditApiService);
  private readonly dialogs = inject(DialogService);
  private readonly films = inject(FilmDialogService);
  private readonly flyers = inject(FlyerDialogService);
  private readonly destroyRef = inject(DestroyRef);
  readonly sizes = inject(FlyerSizeApiService);
  readonly mini = inject(MiniAuditService);
  readonly trackById = trackById;
  readonly filters = catalogChecks.map((value) => ({ value, label: labels[value] }));
  readonly route = listRoute(readQuery, ({ first, check }) => ({ p: first, filtr: check }));
  readonly check = computed(() => this.route.query().check);
  readonly flyerCheck = computed(() => ['scans', 'hq', 'size', 'duplicates', 'mini'].includes(this.check()));
  readonly selected = form(linkedSignal(this.check));
  readonly year = signal(String(new Date().getFullYear()));
  readonly validYear = computed(() => /^[1-9]\d{3}$/.test(this.year()));
  readonly list = pagedList(
    this.route.query,
    (query) => {
      if (query.check !== 'mini') return this.api.getPage(query);
      const matches = this.mini.results();
      return of({ data: matches.slice(query.first, query.first + query.rows), totalRecords: matches.length });
    },
    this.route.page
  );

  constructor() {
    effect(() => {
      if (this.check() !== 'mini') untracked(() => this.mini.stop());
      if (this.flyerCheck()) untracked(() => this.sizes.load());
    });
    this.flyers.onSaved((flyer) => {
      if (this.check() === 'mini') this.mini.recheck(flyer, this.year());
      else this.list.reload();
    });
  }

  edit(item: CatalogIssueDto) {
    if (item.kind === 'flyer') {
      this.flyers.open(item._id);
      return;
    }
    if (item.kind === 'film') {
      this.films.open(item._id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(this.list.reload);
      return;
    }
    openDistributorDialog(this.dialogs, item)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.films.invalidateDistributors();
        this.list.reload();
      });
  }
}
