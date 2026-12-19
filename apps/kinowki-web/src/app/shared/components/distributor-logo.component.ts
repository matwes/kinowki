import { Component, computed, input, linkedSignal } from '@angular/core';

import { distributorLogoMaxLength, distributorLogoPattern } from '@kinowki/shared';
import { cdnImageUrl } from '../utils/flyer-image';

@Component({
  selector: 'app-distributor-logo',
  host: { 'aria-hidden': 'true', '[class.compact]': 'compact()', '[class.placeholder]': '!src()' },
  template: `
    @if (src(); as url) {
      <img [src]="url" alt="" width="28" height="28" (error)="showFallback(url)" />
    } @else if (compact()) {
      <i class="pi pi-building"></i>
    } @else {
      {{ initials() }}
    }
  `,
  styleUrl: './distributor-logo.component.sass',
})
export class DistributorLogoComponent {
  readonly compact = input(false);
  readonly name = input.required<string>();
  readonly logo = input<string | null>();
  readonly src = linkedSignal(() => {
    const file = this.logo();
    return file && file.length <= distributorLogoMaxLength && distributorLogoPattern.test(file)
      ? cdnImageUrl('logos/' + file)
      : null;
  });
  readonly initials = computed(() => {
    const words = this.name().match(/[\p{L}\p{N}]+/gu);
    if (!words) return '';
    return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
  });

  showFallback(url: string) {
    if (this.src() !== url) return;
    this.src.set(null);
    console.warn(`[logo] Nie udało się wczytać ${url}`);
  }
}
