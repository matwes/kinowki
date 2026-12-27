import { afterNextRender, DestroyRef, Directive, ElementRef, inject, signal } from '@angular/core';

@Directive({
  selector: '[appScrollHeader]',
  host: { '[class.header-hidden]': 'offset() !== 0', '[style.--list-header-offset]': 'offset() + "px"' },
})
export class ScrollHeaderDirective {
  protected readonly offset = signal(0);

  constructor() {
    const root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const viewport =
        root.querySelector<HTMLElement>('[data-list-viewport], .p-datatable-table-container, .p-dataview-content') ??
        root;
      const header = root.querySelector<HTMLElement>(
        '.list-toolbar, .collection-header, .p-dataview-header, .p-datatable-header, .p-datatable-thead'
      );
      if (!header) return;

      const sticky = viewport.contains(header);
      const mobile = matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)');
      const listeners = new AbortController();
      const options = { signal: listeners.signal };
      let previous = 0;
      const reveal = () => {
        previous = Math.max(0, viewport.scrollTop);
        this.offset.set(0);
      };
      const headerHeight = () => Math.ceil(header.getBoundingClientRect().height);
      const scroll = () => {
        if (!mobile.matches) return;
        const max = viewport.scrollHeight - viewport.clientHeight;
        const top = Math.max(0, Math.min(viewport.scrollTop, max));
        if (top > 0 && Math.abs(top - previous) < 12) return;
        // A toolbar outside the scroll area frees space as it slides away.
        // Clamping at the new bottom is not an upward gesture.
        if (this.offset() && top > 0 && top >= max - 1) {
          previous = top;
          return;
        }
        if (top <= previous) return reveal();
        previous = top;
        if (this.offset()) return;
        const height = headerHeight();
        // An external toolbar must leave enough scroll range to reveal it again.
        if (top >= height && (sticky || max > height)) this.offset.set(-height);
      };

      viewport.addEventListener('scroll', scroll, { ...options, passive: true });
      header.addEventListener('focusin', reveal, options);
      mobile.addEventListener('change', reveal, options);
      // Rotation can reflow filters without leaving the mobile breakpoint.
      const resize = new ResizeObserver(() => {
        if (this.offset() && headerHeight() !== -this.offset()) reveal();
      });
      resize.observe(header);
      destroy.onDestroy(() => {
        listeners.abort();
        resize.disconnect();
      });
    });
  }
}
