import { afterRenderEffect, Component, computed, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Popover } from '@openng/optimus-ui/popover';

import { releaseTypeMap } from '@kinowki/shared';
import { FlyerApiService } from '../../../core/api/flyer-api.service';
import { apiErrorMessage } from '../../../core/errors/api-error';
import { ListErrorComponent } from '../../list/list-error.component';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { FlyerMetadataComponent } from './flyer-metadata.component';

@Component({
  selector: 'app-flyer-passport-details',
  templateUrl: './flyer-passport-details.component.html',
  styleUrl: './flyer-passport-details.component.sass',
  imports: [FlyerMetadataComponent, ListErrorComponent, ReleaseDatePipe, RouterLink],
})
export class FlyerPassportDetailsComponent {
  private readonly api = inject(FlyerApiService);
  private readonly panel = inject(Popover);
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');

  readonly flyerId = input.required<string>();
  readonly closeRequested = output<void>();

  readonly releaseTypes = releaseTypeMap;
  readonly passport = rxResource({
    params: () => this.flyerId(),
    stream: ({ params }) => this.api.getPassport(params),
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
