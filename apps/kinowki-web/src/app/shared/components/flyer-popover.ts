import { afterNextRender, inject, Injector, type Signal, signal } from '@angular/core';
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
