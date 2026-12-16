import { afterRenderEffect, Component, computed, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Popover } from '@openng/optimus-ui/popover';
import { of } from 'rxjs';

import { type FlyerPassportDto, releaseTypeMap } from '@kinowki/shared';
import { FlyerApiService } from '../../../core/api/flyer-api.service';
import { apiErrorMessage } from '../../../core/errors/api-error';
import { ListErrorComponent } from '../../list/list-error.component';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { FilmSummaryComponent } from '../film-summary/film-summary.component';
import { FlyerMetadataComponent } from './flyer-metadata.component';

@Component({
  selector: 'app-flyer-passport-details',
  templateUrl: './flyer-passport-details.component.html',
  styleUrl: './flyer-passport-details.component.sass',
  imports: [FilmSummaryComponent, FlyerMetadataComponent, ListErrorComponent, ReleaseDatePipe],
})
export class FlyerPassportDetailsComponent {
  private readonly api = inject(FlyerApiService);
  private readonly panel = inject(Popover);
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');

  readonly flyer = input.required<string | FlyerPassportDto>();
  readonly closeRequested = output<void>();

  readonly releaseTypes = releaseTypeMap;
  readonly passport = rxResource({
    params: this.flyer,
    stream: ({ params }) => (typeof params === 'string' ? this.api.getPassport(params) : of(params)),
  });
  readonly error = computed(() => {
    const error = this.passport.error();
    return error && apiErrorMessage(error, 'Nie udało się pobrać szczegółów ulotki.');
  });

  focusClose() {
    this.closeButton().nativeElement.focus({ preventScroll: true });
  }

  constructor() {
    // The full content can be taller than the loading state and flip the panel above its trigger.
    afterRenderEffect(() => {
      if (!this.passport.isLoading()) this.panel.align();
    });
  }
}
