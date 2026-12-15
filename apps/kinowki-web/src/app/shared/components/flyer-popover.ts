import { afterNextRender, inject, Injector, type Signal, signal } from '@angular/core';
import type { Popover } from '@openng/optimus-ui/popover';

// Each Optimus popover registers a document listener. Mount only the active one.
export function flyerPopover(panel: Signal<Popover | undefined>) {
  const injector = inject(Injector);
  const visible = signal(false);

  function show(target: EventTarget | null) {
    if (!target || visible()) return;
    visible.set(true);
    afterNextRender(() => panel()?.show(null, target), { injector });
  }

  function toggle(event: Event) {
    if (visible()) panel()?.hide();
    else show(event.currentTarget);
  }

  return { visible, show, toggle };
}
