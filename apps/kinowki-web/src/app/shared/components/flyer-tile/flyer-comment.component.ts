import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'app-flyer-comment',
  template: `
    <button
      type="button"
      [disabled]="!truncated()"
      [style.--ellipsis-offset.px]="ellipsisOffset()"
      [attr.aria-expanded]="truncated() ? expanded() : null"
      (pointerenter)="preview($event)"
      (pointerleave)="leave($event)"
      (click)="toggle()"
      (blur)="close()">
      <span #content>{{ text() }}</span>
    </button>
  `,
  styleUrl: './flyer-comment.component.sass',
})
export class FlyerCommentComponent {
  readonly text = input.required<string>();
  readonly ellipsisOffset = signal<number | null>(null);
  readonly truncated = computed(() => this.ellipsisOffset() !== null);
  readonly expanded = signal(false);
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterRenderEffect({
      read: (cleanup) => {
        this.text();
        const content = this.content().nativeElement;
        const observer = new ResizeObserver(() => {
          // Keep the ellipsis next to the last word even when a long word wraps early.
          const range = document.createRange();
          range.selectNodeContents(content);
          const lines = range.getClientRects();
          const first = lines[0];
          const clipped = first && lines[lines.length - 1].top > first.top;
          this.ellipsisOffset.set(clipped ? first.width / 2 : null);
          if (!clipped) this.close();
        });
        observer.observe(content);
        cleanup(() => observer.disconnect());
      },
    });
    destroyRef.onDestroy(() => clearTimeout(this.timer));
    effect((cleanup) => {
      if (!this.expanded()) return;
      const dismiss = (event: KeyboardEvent) => {
        if (event.key === 'Escape') this.close();
      };
      document.addEventListener('keydown', dismiss);
      cleanup(() => document.removeEventListener('keydown', dismiss));
    });
  }

  preview(event: PointerEvent) {
    if (event.pointerType === 'mouse' && this.truncated()) {
      this.timer = setTimeout(() => this.expanded.set(true), 180);
    }
  }

  leave(event: PointerEvent) {
    if (event.pointerType === 'mouse') this.close();
  }

  toggle() {
    clearTimeout(this.timer);
    this.expanded.update((open) => !open);
  }

  close() {
    clearTimeout(this.timer);
    this.expanded.set(false);
  }
}
