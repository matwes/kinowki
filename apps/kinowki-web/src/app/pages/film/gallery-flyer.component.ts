import { Component, computed, inject, input, output } from '@angular/core';

import { flyerTypeMap, type SavedFlyerStatusDto } from '@kinowki/shared';
import { FlyerSizeApiService } from '../../core/api/flyer-size-api.service';
import { DistributorBadgeComponent } from '../../shared/components/distributor-badge';
import { FlyerPassportComponent } from '../../shared/components/flyer-passport';
import { FlyerScansComponent } from '../../shared/components/flyer-scans/flyer-scans.component';
import { FlyerCountsComponent } from '../../shared/components/flyer-tile/flyer-counts.component';
import { UserFlyerStatusButtonComponent } from '../../shared/components/user-flyer-status-button';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { type Edition, galleryScans, type ScanSide } from './film-gallery';

@Component({
  selector: 'app-gallery-flyer',
  templateUrl: './gallery-flyer.component.html',
  styleUrl: './gallery-flyer.component.sass',
  host: { role: 'article', '[attr.aria-label]': 'description().title' },
  imports: [
    DistributorBadgeComponent,
    FlyerCountsComponent,
    FlyerPassportComponent,
    FlyerScansComponent,
    UserFlyerStatusButtonComponent,
    VisibleToDirective,
  ],
})
export class GalleryFlyerComponent {
  private readonly sizes = inject(FlyerSizeApiService);
  readonly edition = input.required<Edition>();
  readonly number = input.required<number>();
  readonly showRelease = input.required<boolean>();
  readonly selected = input(false);
  readonly side = input.required<ScanSide>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly flyer = computed(() => this.edition().flyer);
  readonly scans = computed(() => galleryScans(this.flyer(), this.side()));
  readonly description = computed(() => {
    const { note, kindNote, size, type } = this.flyer();
    const format = size && this.sizes.labels().get(size);
    const material = type && flyerTypeMap[type];
    const title = note || kindNote || (type !== 1 && material) || 'Ulotka ' + this.number();
    const side = this.scans().single && (this.side() === 'back' ? 'jednostronna · awers' : 'jednostronna');
    const details = [format, material, kindNote, side].filter((part) => part && part !== title).join(' · ');
    return { title, details };
  });

  constructor() {
    this.sizes.load();
  }
}
