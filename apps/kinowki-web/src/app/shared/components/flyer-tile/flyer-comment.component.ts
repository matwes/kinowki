import { Component, DestroyRef, inject, input, viewChild } from '@angular/core';
import { Popover } from '@openng/optimus-ui/popover';

import { flyerPopover } from '../flyer-popover';

@Component({
  selector: 'app-flyer-comment',
  imports: [Popover],
  template: `
    <button
      type="button"
      aria-haspopup="dialog"
      [attr.aria-expanded]="popover.visible()"
      [attr.aria-label]="'Informacje o ulotce, ' + date()"
      (pointerenter)="preview($event)"
      (pointerleave)="leave($event)"
      (click)="toggle($event)">
      <time>{{ date() }}</time>
      <i class="pi pi-info-circle" aria-hidden="true"></i>
    </button>
    @if (popover.visible()) {
      <p-popover ariaLabel="Informacje o ulotce" [focusOnShow]="false" (onHide)="popover.visible.set(false)">
        <div class="description" (pointerenter)="cancelTimer()" (pointerleave)="leave($event)">
          {{ text() }}
        </div>
      </p-popover>
    }
  `,
  styleUrl: './flyer-comment.component.sass',
})
export class FlyerCommentComponent {
  readonly text = input.required<string>();
  readonly date = input.required<string>();
  private readonly panel = viewChild(Popover);
  readonly popover = flyerPopover(this.panel);
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancelTimer());
  }

  preview(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    this.cancelTimer();
    const target = event.currentTarget;
    this.timer = setTimeout(() => this.popover.show(target), 180);
  }

  leave(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    this.cancelTimer();
    // Allow time to cross the gap between the date and the floating panel.
    this.timer = setTimeout(() => this.panel()?.hide(), 180);
  }

  toggle(event: Event) {
    this.cancelTimer();
    this.popover.toggle(event);
  }

  cancelTimer() {
    clearTimeout(this.timer);
  }
}
