import { afterNextRender, DestroyRef, ElementRef, inject, Injector, type Signal, signal } from '@angular/core';
import type { Popover } from '@openng/optimus-ui/popover';

// Each Optimus popover registers a document listener. Mount only the active one.
export function flyerPopover(panel: Signal<Popover | undefined>) {
  const injector = inject(Injector);
  const visible = signal(false);

  function toggle({ currentTarget }: Event) {
    if (visible()) {
      panel()?.hide();
    } else if (currentTarget) {
      visible.set(true);
      afterNextRender(() => panel()?.show(null, currentTarget), { injector });
    }
  }

  return { visible, toggle };
}

// Keep the panel anchored when scans load, a checkbox appears or the note grows.
export function alignFlyerPopoverOnResize(panel: Popover) {
  const host = inject<ElementRef<HTMLElement>>(ElementRef);
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    const observer = new ResizeObserver(() => panel.align());
    observer.observe(host.nativeElement);
    destroyRef.onDestroy(() => observer.disconnect());
  });
}
