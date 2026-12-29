import { Component, computed, input, signal } from '@angular/core';

import type { ImageDto } from '@kinowki/shared';
import { flyerImage } from '../../../shared/utils/flyer-image';

function file(name: string, url: string) {
  return { name, url, status: signal<'Sprawdzanie' | 'OK' | 'Niedostępny'>('Sprawdzanie') };
}

@Component({
  selector: 'app-scan-preview',
  styleUrl: './scan-preview.component.sass',
  template: `
    <div class="preview">
      @for (scan of files(); track scan) {
        <img
          [src]="scan.url"
          alt=""
          [hidden]="scan.status() !== 'OK'"
          (load)="scan.status.set('OK')"
          (error)="scan.status.set('Niedostępny')" />
      } @empty {
        @if (image(); as item) {
          <span>{{ item.original === 'blank' ? 'Pusta strona' : 'Brak ścieżki' }}</span>
        } @else {
          <i class="pi pi-image" aria-hidden="true"></i>
        }
      }
    </div>
    <div class="checks" aria-live="polite">
      <ng-content />
      @for (scan of files(); track scan) {
        <span [class.missing]="scan.status() === 'Niedostępny'" [title]="scan.status()">
          <i class="pi" aria-hidden="true" [class]="icons[scan.status()]"></i>
          {{ scan.name }}<span class="status"> {{ scan.status() }}</span>
        </span>
      }
    </div>
  `,
})
export class ScanPreviewComponent {
  readonly icons = { OK: 'pi-check', Niedostępny: 'pi-exclamation-triangle', Sprawdzanie: 'pi-clock' };
  readonly image = input.required<ImageDto | null>();
  readonly files = computed(() => {
    const image = this.image();
    const scan = image && flyerImage(image, 'small');
    if (!scan) return [];
    const files = [file('Oryginał', scan.original)];
    if (scan.hasThumbnail) files.push(file('Thumbnail', scan.fallback ?? scan.src));
    if (scan.fallback) files.push(file('Mini', scan.src));
    return files;
  });
}
