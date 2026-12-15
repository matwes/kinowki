import { Component, computed, inject, input, signal } from '@angular/core';
import { ImageModule } from '@openng/optimus-ui/image';

import type { ImageDto } from '@kinowki/shared';

import { SessionService } from '../../../core/auth/session.service';
import { flyerImage } from '../../utils/flyer-image';

interface ImageSize {
  width: number;
  height: number;
}

@Component({
  selector: 'app-flyer-scans',
  templateUrl: './flyer-scans.component.html',
  styleUrl: './flyer-scans.component.sass',
  host: {
    class: 'flyer',
    '[class.compact]': 'compact()',
    '[class.fit]': '!!fit()',
    '[class.single]': 'scans().length === 1',
    '[class.horizontal]': 'horizontal()',
    '[class.with-blank]': 'hasBlank()',
  },
  imports: [ImageModule],
})
export class FlyerScansComponent {
  readonly isAdmin = inject(SessionService).isAdmin;
  readonly images = input.required<ImageDto[]>();
  readonly compact = input(false);
  readonly fit = input<'portrait' | 'landscape' | null>(null);
  readonly thumbnails = computed(() => this.compact() || !!this.fit());
  readonly scans = computed(() => this.images().map(flyerImage));
  readonly hasBlank = computed(() => this.scans().some((scan) => scan.original === 'blank'));
  readonly sizes = signal<Record<string, ImageSize>>({});
  readonly aspectRatio = computed(() => {
    const first = this.scans().find((scan) => scan.original !== 'blank');
    const size = first && this.sizes()[first.thumbnail || first.original];
    return size?.height ? size.width / size.height : null;
  });
  readonly horizontal = computed(() => {
    if (this.fit()) return this.fit() === 'landscape';
    return !this.compact() && (this.aspectRatio() ?? 1) > 1;
  });

  loaded(src: string, image: HTMLImageElement) {
    this.sizes.update((sizes) => ({
      ...sizes,
      [src]: { width: image.naturalWidth, height: image.naturalHeight },
    }));
  }
}
