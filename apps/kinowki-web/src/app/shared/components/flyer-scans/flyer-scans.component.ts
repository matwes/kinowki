import { Component, computed, input, linkedSignal } from '@angular/core';
import { ImageModule } from '@openng/optimus-ui/image';

import { FlyerOrientation, type ImageDto } from '@kinowki/shared';

import { flyerImage } from '../../utils/flyer-image';

@Component({
  selector: 'app-flyer-scans',
  templateUrl: './flyer-scans.component.html',
  styleUrl: './flyer-scans.component.sass',
  host: {
    '[class.large]': "size() === 'large'",
    '[style.--ratio]': "size() === 'passport' ? (aspectRatio() ?? 105 / 148) : null",
    '[class.single]': 'scans().length === 1',
    '[class.horizontal]': 'horizontal()',
  },
  imports: [ImageModule],
})
export class FlyerScansComponent {
  readonly images = input.required<ImageDto[]>();
  readonly size = input.required<'small' | 'medium' | 'large' | 'passport'>();
  readonly orientation = input<FlyerOrientation | null>();
  readonly scans = computed(() => this.images().map(flyerImage));

  readonly ratioSource = computed(() => {
    const scans = this.scans();
    const orientation = this.orientation() ?? null;
    const fitPreview = this.size() === 'large' && (scans.length === 1 || orientation === FlyerOrientation.LANDSCAPE);
    const needsRatio = orientation === null || fitPreview || scans.some((scan) => scan.original === 'blank');
    if (!needsRatio) return null;

    const first = scans.find((scan) => scan.original !== 'blank');
    return first?.thumbnail || first?.original;
  });
  readonly aspectRatio = linkedSignal({ source: this.ratioSource, computation: (): number | null => null });

  readonly horizontal = computed(() => {
    const orientation = this.orientation();
    if (orientation === null || orientation === undefined) return (this.aspectRatio() ?? 1) > 1;
    return orientation === FlyerOrientation.LANDSCAPE;
  });

  setAspectRatio(image: HTMLImageElement) {
    if (image.naturalHeight) this.aspectRatio.set(image.naturalWidth / image.naturalHeight);
  }
}
