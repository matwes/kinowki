import {
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  output,
  QueryList,
  signal,
  ViewChildren,
} from '@angular/core';
import type { FlyerDisplayDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { Image, ImageModule } from '@openng/optimus-ui/image';

import { environment } from '../../../environments/environment';
import { FlyerNotePipe } from '../flyer-note';
import { ShowIfLoggedDirective } from '../show-if-logged';
import { UserFlyerStatusButtonComponent } from '../user-flyer-status-button';
import { UserFlyerStatusClassDirective } from '../user-flyer-status-color';
import { UserFlyerUserStatusesButtonComponent } from '../user-flyer-user-statuses-button';

@Component({
  selector: 'app-flyer',
  templateUrl: './flyer.component.html',
  styleUrl: './flyer.component.sass',
  imports: [
    FlyerNotePipe,
    ImageModule,
    ShowIfLoggedDirective,
    UserFlyerStatusButtonComponent,
    UserFlyerStatusClassDirective,
    UserFlyerUserStatusesButtonComponent,
  ],
})
export class FlyerComponent implements AfterViewInit {
  private readonly CDN_URL = environment.cdnUrl;

  flyer = input.required<FlyerDisplayDto>();
  readonly statusChanged = output<SavedFlyerStatusDto>();

  blankWidth = signal(175);

  images = computed(() =>
    this.flyer().images.map((image) => {
      const result = { ...image };

      if (result.original && result.original !== 'blank') {
        result.original = `${this.CDN_URL}${result.original}`;
      }
      if (result.thumbnail) {
        result.thumbnail = `${this.CDN_URL}${result.thumbnail}`;
      }
      return result;
    })
  );

  readonly imageStyles = computed(() => {
    const images = this.images();
    const maxWidth = images.length === 1 ? '6.25rem' : '3.125rem';

    return images.map((_, index) => ({
      'max-width': maxWidth,
      'max-height': '4.5rem',
      'object-fit': 'contain',
      'object-position': images.length === 1 ? 'center' : index % 2 === 0 ? 'right' : 'left',
    }));
  });

  @ViewChildren(Image, { read: ElementRef }) imageEls!: QueryList<ElementRef<HTMLElement>>;

  constructor() {
    effect(() => {
      if (this.flyer()) {
        queueMicrotask(() => this.updateBlankWidth());
      }
    });
  }

  ngAfterViewInit(): void {
    this.updateBlankWidth();
  }

  private updateBlankWidth(): void {
    const firstImageEl = this.imageEls.first?.nativeElement.querySelector('img');
    if (!firstImageEl) {
      return;
    }

    const setWidth = () => this.blankWidth.set(firstImageEl.offsetWidth);

    if (firstImageEl.complete) {
      setWidth();
    } else {
      firstImageEl.addEventListener('load', setWidth, { once: true });
    }
  }
}
