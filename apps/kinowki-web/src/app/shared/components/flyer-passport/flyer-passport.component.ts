import { Component, input, viewChild } from '@angular/core';
import { Popover } from '@openng/optimus-ui/popover';

import { flyerPopover } from '../flyer-popover';
import { FlyerPassportDetailsComponent, type PassportSource } from './flyer-passport-details.component';
import { PassportDialogDirective } from './passport-dialog.directive';

@Component({
  selector: 'app-flyer-passport',
  styleUrl: './flyer-passport.component.sass',
  template: `
    <button
      type="button"
      title="Szczegóły ulotki"
      aria-label="Szczegóły ulotki"
      aria-haspopup="dialog"
      [attr.aria-expanded]="popover.visible()"
      (click)="toggle($event)">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
    </button>
    @if (popover.visible()) {
      @if (mobile) {
        <dialog appPassportDialog #dialog aria-label="Paszport ulotki" (close)="closed()">
          <app-flyer-passport-details [flyer]="flyer()" (closeRequested)="dialog.close()" />
        </dialog>
      } @else {
        <p-popover
          #panel
          ariaLabel="Paszport ulotki"
          appendTo="body"
          [style]="{ 'will-change': 'auto' }"
          (onShow)="details.focusClose()"
          (onHide)="popover.visible.set(false)">
          <app-flyer-passport-details
            #details
            [flyer]="flyer()"
            [style.--available-height.px]="availableHeight"
            (closeRequested)="panel.hide(); restoreFocus()"
            (keydown.escape)="restoreFocus()" />
        </p-popover>
      }
    }
  `,
  imports: [Popover, FlyerPassportDetailsComponent, PassportDialogDirective],
})
export class FlyerPassportComponent {
  readonly flyer = input.required<PassportSource>();

  private readonly panel = viewChild(Popover);
  readonly popover = flyerPopover(this.panel);
  private trigger?: HTMLButtonElement;
  protected mobile = false;
  protected availableHeight = 0;

  toggle(event: Event) {
    if (!(event.currentTarget instanceof HTMLButtonElement)) return;
    this.trigger = event.currentTarget;
    this.mobile = matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)').matches;
    if (this.mobile) {
      this.popover.visible.set(true);
      return;
    }

    const { top, bottom } = this.trigger.getBoundingClientRect();
    this.availableHeight = Math.max(top, window.innerHeight - bottom);
    this.popover.toggle(event);
  }

  protected closed() {
    this.popover.visible.set(false);
    this.restoreFocus();
  }

  protected restoreFocus() {
    this.trigger?.focus({ preventScroll: true });
  }
}
