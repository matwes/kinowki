import { Component, input, viewChild } from '@angular/core';
import { Popover } from '@openng/optimus-ui/popover';

import type { FlyerPassportDto } from '@kinowki/shared';
import { flyerPopover } from '../flyer-popover';
import { FlyerPassportDetailsComponent } from './flyer-passport-details.component';

@Component({
  selector: 'app-flyer-passport',
  styleUrl: './flyer-passport.component.sass',
  template: `
    <button
      type="button"
      title="Szczegóły ulotki"
      aria-label="Szczegóły ulotki"
      [attr.aria-description]="date() || null"
      aria-haspopup="dialog"
      [attr.aria-expanded]="popover.visible()"
      (click)="toggle($event)">
      @if (date()) {
        <time>{{ date() }}</time>
      }
      <i class="pi pi-info-circle" aria-hidden="true"></i>
    </button>
    @if (popover.visible()) {
      <p-popover
        #panel
        ariaLabel="Paszport ulotki"
        appendTo="body"
        (onShow)="details.focusClose()"
        (onHide)="popover.visible.set(false)">
        <app-flyer-passport-details
          #details
          [flyer]="flyer()"
          (closeRequested)="panel.hide(); trigger?.focus()"
          (keydown.escape)="trigger?.focus()" />
      </p-popover>
    }
  `,
  imports: [Popover, FlyerPassportDetailsComponent],
})
export class FlyerPassportComponent {
  readonly flyer = input.required<string | FlyerPassportDto>();
  readonly date = input<string>();

  private readonly panel = viewChild(Popover);
  readonly popover = flyerPopover(this.panel);
  protected trigger?: HTMLButtonElement;

  toggle(event: Event) {
    if (event.currentTarget instanceof HTMLButtonElement) this.trigger = event.currentTarget;
    this.popover.toggle(event);
  }
}
