import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationSkipped, Router } from '@angular/router';
import { Popover } from '@openng/optimus-ui/popover';
import { of } from 'rxjs';

import { type FlyerDto, type SmallFlyerDto, releaseTypeMap } from '@kinowki/shared';
import { FlyerApiService } from '../../../core/api/flyer-api.service';
import { FlyerSizeApiService } from '../../../core/api/flyer-size-api.service';
import { apiErrorMessage } from '../../../core/errors/api-error';
import { FlyerDialogService } from '../../../pages/flyers/flyer-dialog';
import { VisibleToDirective } from '../../directives/visible-to.directive';
import { ListErrorComponent } from '../../list/list-error.component';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { firstScan } from '../../utils/flyer-image';
import { DistributorLinksComponent } from '../distributor-links.component';
import { FilmSummaryComponent } from '../film-summary/film-summary.component';
import { FlyerScansComponent } from '../flyer-scans/flyer-scans.component';
import { FlyerMetadataComponent } from './flyer-metadata.component';

export type PassportSource = Pick<SmallFlyerDto, '_id' | 'images'> | FlyerDto;

@Component({
  selector: 'app-flyer-passport-details',
  templateUrl: './flyer-passport-details.component.html',
  styleUrl: './flyer-passport-details.component.sass',
  host: { '[class.modal]': 'modal' },
  imports: [
    DistributorLinksComponent,
    FilmSummaryComponent,
    FlyerScansComponent,
    FlyerMetadataComponent,
    ListErrorComponent,
    ReleaseDatePipe,
    VisibleToDirective,
  ],
})
export class FlyerPassportDetailsComponent {
  private readonly editor = inject(FlyerDialogService);
  private readonly api = inject(FlyerApiService);
  private readonly panel = inject(Popover, { optional: true });
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');

  readonly sizes = inject(FlyerSizeApiService);
  readonly flyer = input.required<PassportSource>();
  readonly closeRequested = output<void>();

  readonly modal = !this.panel;
  readonly releaseTypes = releaseTypeMap;
  readonly cover = computed(() => {
    const scan = firstScan(this.flyer().images);
    return scan ? [scan] : [];
  });
  readonly passport = rxResource({
    params: () => {
      const flyer = this.flyer();
      return 'kind' in flyer ? flyer : flyer._id;
    },
    stream: ({ params }) => (typeof params === 'string' ? this.api.getPassport(params) : of(params)),
  });
  readonly error = computed(() => {
    const error = this.passport.error();
    return error && apiErrorMessage(error, 'Nie udało się pobrać szczegółów ulotki.');
  });

  constructor() {
    // The current tile can survive navigation to another selection on the same page.
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event instanceof NavigationEnd || event instanceof NavigationSkipped) this.closeRequested.emit();
      });
    this.sizes.load();
    const panel = this.panel;
    if (!panel) return;
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      // Both the release details and the scan's natural aspect ratio arrive asynchronously.
      const observer = new ResizeObserver(() => panel.align());
      observer.observe(host.nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  edit() {
    const source = this.flyer();
    this.closeRequested.emit();
    this.editor.open('revision' in source ? source : source._id);
  }

  focusClose() {
    this.closeButton().nativeElement.focus({ preventScroll: true });
  }
}
