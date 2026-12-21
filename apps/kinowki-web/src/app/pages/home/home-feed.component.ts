import { afterRenderEffect, Component, computed, ElementRef, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { HomeDto } from '@kinowki/shared';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';
import { cdnImageUrl } from '../../shared/utils/flyer-image';

@Component({
  selector: 'app-home-feed',
  templateUrl: './home-feed.component.html',
  styleUrl: './home-feed.component.sass',
  imports: [RouterLink, ReleaseDatePipe],
})
export class HomeFeedComponent {
  readonly data = input.required<HomeDto>();
  private readonly rail = viewChild.required<ElementRef<HTMLElement>>('rail');
  private readonly latestButton = viewChild.required<ElementRef<HTMLButtonElement>>('latestButton');
  protected readonly latest = signal(false);
  protected readonly covers = computed(() => (this.latest() ? this.data().latest : this.data().premieres));
  protected readonly imageUrl = cdnImageUrl;
  protected readonly atStart = signal(true);
  protected readonly atEnd = signal(true);

  constructor() {
    afterRenderEffect((onCleanup) => {
      this.covers();
      const rail = this.rail().nativeElement;
      rail.scrollTo({ left: 0, behavior: 'instant' });
      const observer = new ResizeObserver(() => this.updateArrows());
      observer.observe(rail);
      onCleanup(() => observer.disconnect());
    });
  }

  updateArrows() {
    const rail = this.rail().nativeElement;
    this.atStart.set(rail.scrollLeft < 2);
    this.atEnd.set(rail.scrollWidth - rail.clientWidth - rail.scrollLeft < 2);
  }

  move(direction: number) {
    const rail = this.rail().nativeElement;
    rail.scrollBy({ left: direction * rail.clientWidth });
  }

  showLatest() {
    this.latest.set(true);
    const button = this.latestButton().nativeElement;
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: 'start' });
  }
}
