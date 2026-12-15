import { DestroyRef, inject } from '@angular/core';

const key = 'kinowki-session';

export function connectSessionTabs(refresh: () => void) {
  const destroy = inject(DestroyRef);
  // A page restored from the back/forward cache may have missed a notification.
  const resume = (event: PageTransitionEvent) => {
    if (event.persisted) refresh();
  };
  window.addEventListener('pageshow', resume);
  destroy.onDestroy(() => window.removeEventListener('pageshow', resume));

  // Messages only invalidate the local view. The API determines the actual account.
  try {
    const channel = new BroadcastChannel(key);
    channel.onmessage = refresh;
    destroy.onDestroy(() => channel.close());
    return () => channel.postMessage('changed');
  } catch {
    const receive = (event: StorageEvent) => {
      if (event.key === key && event.newValue) refresh();
    };
    window.addEventListener('storage', receive);
    destroy.onDestroy(() => window.removeEventListener('storage', receive));
    return () => {
      try {
        localStorage.setItem(key, 'changed');
        localStorage.removeItem(key);
      } catch {
        // Storage and cross-tab messaging may both be disabled by the browser.
      }
    };
  }
}
