import { defer, type Observable, shareReplay, tap } from 'rxjs';

import type { FlyerPassportDto } from '@kinowki/shared';
import { apiUrl } from './api-url';

const catalogUrls = ['flyer', 'film', 'release', 'distributor', 'tag'].map(apiUrl);
const ttl = 5 * 60_000;

export function changesFlyerPassport(method: string, url: string): boolean {
  return (
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
    catalogUrls.some((path) => url === path || url.startsWith(path + '/'))
  );
}

interface CacheEntry {
  readonly request: Observable<FlyerPassportDto>;
  expiresAt: number;
}

export class FlyerPassportCache {
  private readonly entries = new Map<string, CacheEntry>();

  get(id: string, load: () => Observable<FlyerPassportDto>) {
    return defer(() => {
      const now = Date.now();
      for (const [key, entry] of this.entries) {
        if (entry.expiresAt <= now) this.entries.delete(key);
      }

      const cached = this.entries.get(id);
      if (cached) return cached.request;

      const entry: CacheEntry = {
        expiresAt: Infinity,
        request: load().pipe(
          tap({
            next: () => {
              entry.expiresAt = Date.now() + ttl;
            },
            error: () => {
              if (this.entries.get(id) === entry) this.entries.delete(id);
            },
          }),
          // Closing a popover must not cancel a request another tile can reuse.
          shareReplay({ bufferSize: 1, refCount: false })
        ),
      };
      this.entries.set(id, entry);
      return entry.request;
    });
  }

  clear() {
    this.entries.clear();
  }
}
