import { afterNextRender, inject, Injector, type Signal, signal } from '@angular/core';
import type { Popover } from '@openng/optimus-ui/popover';

// Each Optimus popover registers a document listener. Mount only the active one.
export function flyerPopover(panel: Signal<Popover | undefined>) {
  const injector = inject(Injector);
  const visible = signal(false);

  function toggle(event: Event) {
    if (visible()) {
      panel()?.hide();
      return;
    }
    const target = event.currentTarget;
    visible.set(true);
    afterNextRender(() => panel()?.show(null, target), { injector });
  }

  return { visible, toggle };
}
