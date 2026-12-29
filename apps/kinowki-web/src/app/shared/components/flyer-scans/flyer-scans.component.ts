import { Component, computed, input, linkedSignal } from '@angular/core';
import { ImageModule } from '@openng/optimus-ui/image';

import type { FlyerOrientation, ImageDto } from '@kinowki/shared';

import { firstScan, flyerImage, type FlyerScan, type ScanSize, shouldStackScans } from '../../utils/flyer-image';

@Component({
  selector: 'app-flyer-scans',
  templateUrl: './flyer-scans.component.html',
  styleUrl: './flyer-scans.component.sass',
  host: {
    '[class.large]': 'large()',
    '[style.--ratio]': 'previewRatio()',
    '[style.--scan-count]': 'large() && stacked() ? scans().length : null',
    '[class.single]': 'scans().length === 1',
    '[class.stacked]': 'stacked()',
  },
  imports: [ImageModule],
})
export class FlyerScansComponent {
  readonly images = input.required<ImageDto[]>();
  readonly size = input.required<ScanSize>();
  readonly orientation = input<FlyerOrientation | null>();
  readonly large = computed(() => this.size() === 'large' || this.size() === 'gallery');
  readonly scans = linkedSignal(() => {
    const size = this.size();
    return this.images().map((image) => flyerImage(image, size));
  });

  // A mini fallback or a status update does not change the proportions of the flyer.
  private readonly source = computed(() => firstScan(this.images())?.original);
  readonly aspectRatio = linkedSignal({ source: this.source, computation: (): number | null => null });
  readonly stacked = computed(
    () => this.scans().length > 1 && shouldStackScans(this.aspectRatio(), this.orientation())
  );
  readonly previewRatio = computed(() => {
    if (this.size() === 'passport') return this.aspectRatio() ?? 105 / 148;
    if (this.large() && (this.scans().length === 1 || this.stacked())) return this.aspectRatio();
    return null;
  });

  useFallback(scan: FlyerScan) {
    const src = scan.fallback;
    if (!src) return;
    console.warn(`[mini] Nie udało się wczytać ${scan.src} → używam ${src}`);
    this.scans.update((scans) => scans.map((item) => (item === scan ? { ...scan, src, fallback: undefined } : item)));
  }

  setAspectRatio(image: HTMLImageElement) {
    // The first successful load is enough, even when the other side is blank or missing.
    if (this.aspectRatio() !== null) return;
    if (this.scans().length === 1 && (this.size() === 'small' || this.size() === 'medium')) return;
    if (image.naturalHeight) this.aspectRatio.set(image.naturalWidth / image.naturalHeight);
  }
}
