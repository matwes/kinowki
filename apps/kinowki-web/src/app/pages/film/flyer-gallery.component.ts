import { Component, input, model, output } from '@angular/core';

import type { SavedFlyerStatusDto } from '@kinowki/shared';
import type { Edition, ScanSide } from './film-gallery';
import { GalleryFlyerComponent } from './gallery-flyer.component';

@Component({
  selector: 'app-flyer-gallery',
  imports: [GalleryFlyerComponent],
  templateUrl: './flyer-gallery.component.html',
  styleUrl: './flyer-gallery.component.sass',
})
export class FlyerGalleryComponent {
  readonly editions = input.required<Edition[]>();
  readonly selectedId = input<string>();
  readonly showRelease = input(false);
  readonly side = model<ScanSide>('both');
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly sides = [
    { value: 'front', label: 'Awers' },
    { value: 'back', label: 'Rewers' },
    { value: 'both', label: 'Obie strony' },
  ] as const;
}
