import { I18nPluralPipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';

import {
  summarizeFlyerReleases,
  type FlyerReleaseDto,
  type LargeFlyerDto,
  type SavedFlyerStatusDto,
} from '@kinowki/shared';
import { VisibleToDirective } from '../../directives/visible-to.directive';
import { flyerLabels } from '../../utils/catalog-labels';
import { ReleaseDatePipe } from '../../pipes/release-date';
import { DistributorLinksComponent } from '../distributor-links.component';
import { FlyerMetadataComponent, FlyerPassportComponent } from '../flyer-passport';
import { FlyerScansComponent } from '../flyer-scans/flyer-scans.component';
import { FlyerCountsComponent } from './flyer-counts.component';
import { UserFlyerStatusButtonComponent } from '../user-flyer-status-button';
import { FlyerTitleComponent } from './flyer-title.component';

@Component({
  selector: 'app-large-flyer',
  templateUrl: './large-flyer.component.html',
  styleUrl: './large-flyer.component.sass',
  host: { role: 'article', '[attr.aria-label]': 'flyer().filterName' },
  imports: [
    DistributorLinksComponent,
    FlyerMetadataComponent,
    FlyerPassportComponent,
    FlyerScansComponent,
    FlyerTitleComponent,
    FlyerCountsComponent,
    I18nPluralPipe,
    ReleaseDatePipe,
    UserFlyerStatusButtonComponent,
    VisibleToDirective,
  ],
})
export class LargeFlyerComponent {
  readonly flyer = input.required<LargeFlyerDto>();
  readonly summary = computed(() => summarizeFlyerReleases(this.flyer().releases));
  readonly editDisabled = input(false);

  readonly flyerLabels = flyerLabels;
  readonly showGallery = output<FlyerReleaseDto>();
  readonly duplicate = output<void>();
  readonly edit = output<void>();
  readonly remove = output<void>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
}
