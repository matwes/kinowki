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
  readonly scans = computed(() => this.images().map(flyerImage));
  readonly hasBlank = computed(() => this.scans().some((scan) => scan.original === 'blank'));
  readonly sizes = signal<Record<string, ImageSize>>({});
  readonly horizontal = computed(() => {
    if (this.compact()) return false;
    const first = this.scans().find((scan) => scan.original !== 'blank');
    const size = first && this.sizes()[first.thumbnail || first.original];
    return !!size && size.width > size.height;
  });

  loaded(src: string, image: HTMLImageElement) {
    this.sizes.update((sizes) => ({
      ...sizes,
      [src]: { width: image.naturalWidth, height: image.naturalHeight },
    }));
  }
}
