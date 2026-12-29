import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { OpenngIcons } from '@openng/optimus-ui/api';

import { flyerKindMap, flyerTypeMap, FlyerOrientation, type FlyerPassportDto } from '@kinowki/shared';
import { FlyerSizeApiService } from '../../../core/api/flyer-size-api.service';

const kindIcons: Readonly<Partial<Record<number, string>>> = {
  2: OpenngIcons.MAP_MARKER,
  3: OpenngIcons.STAR,
  4: OpenngIcons.PLAY_CIRCLE,
  5: OpenngIcons.TICKET,
  6: OpenngIcons.MEGAPHONE,
  7: OpenngIcons.LOCK,
};

const orientations = {
  [FlyerOrientation.PORTRAIT]: { name: 'pionowa', icon: 'pi-arrows-v' },
  [FlyerOrientation.LANDSCAPE]: { name: 'pozioma', icon: 'pi-arrows-h' },
  [FlyerOrientation.SQUARE]: { name: 'kwadratowa', icon: 'pi-stop' },
};

@Component({
  selector: 'app-flyer-metadata',
  templateUrl: './flyer-metadata.component.html',
  styleUrl: './flyer-metadata.component.sass',
  host: { '[class.summary]': 'summary()' },
})
export class FlyerMetadataComponent {
  readonly sizes = inject(FlyerSizeApiService);
  readonly flyer = input.required<FlyerPassportDto>();
  readonly summary = input(false);
  readonly expanded = input(false);
  readonly showMore = output<MouseEvent>();

  protected readonly types = flyerTypeMap;
  protected readonly kindIcons = kindIcons;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly chips = viewChildren<ElementRef<HTMLElement>>('chip');
  private readonly more = viewChild<ElementRef<HTMLButtonElement>>('more');
  protected readonly hiddenCount = signal(0);

  readonly orientation = computed(() => {
    const { orientation } = this.flyer();
    if (this.summary() || orientation === null || orientation === undefined) return null;
    return orientations[orientation];
  });
  readonly circulation = computed(() => {
    const { kind, kindNote } = this.flyer();
    const label = flyerKindMap[kind] ?? 'nieznany';
    if (this.summary()) return kindNote || (kind === 1 ? null : label);
    return kindNote ? `${label} · ${kindNote}` : label;
  });

  constructor() {
    afterRenderEffect((onCleanup) => {
      const more = this.more()?.nativeElement;
      if (!more) return;

      const row = this.host.nativeElement;
      const chips = this.chips().map((ref) => ref.nativeElement);
      const observer = new ResizeObserver(() => {
        const gap = parseFloat(getComputedStyle(row).columnGap);
        const widths = chips.map((chip) => chip.getBoundingClientRect().width + gap);
        let remaining = row.getBoundingClientRect().width + gap;
        if (widths.reduce((sum, width) => sum + width, 0) > remaining) {
          remaining -= more.getBoundingClientRect().width + gap;
        }

        // DOM order determines priority. CSS keeps the note last in the visible row.
        let hidden = 0;
        chips.forEach((chip, index) => {
          const fits = widths[index] <= remaining;
          chip.classList.toggle('omitted', !fits);
          if (fits) remaining -= widths[index];
          else hidden++;
        });
        this.hiddenCount.set(hidden);
      });
      for (const element of [row, more, ...chips]) observer.observe(element);
      onCleanup(() => observer.disconnect());
    });
  }
}
