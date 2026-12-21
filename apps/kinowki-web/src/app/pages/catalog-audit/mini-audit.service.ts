import { computed, DestroyRef, inject, Service, signal } from '@angular/core';
import { from, map, mergeMap, Observable, of, type Subscription, switchMap, timeout } from 'rxjs';

import type { CatalogIssueDto, StoredFlyerDto } from '@kinowki/shared';
import { CatalogAuditApiService } from '../../core/api/catalog-audit-api.service';
import { flyerImage } from '../../shared/utils/flyer-image';

type Flyer = Extract<CatalogIssueDto, { kind: 'flyer' }>;

// Load the actual mini without the tile's fallback. Cross-origin image loads don't require CORS.
function available(url: string) {
  return new Observable<boolean>((subscriber) => {
    const image = new Image();
    const finish = (ok: boolean) => {
      subscriber.next(ok);
      subscriber.complete();
    };
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = url;
    return () => {
      image.onload = image.onerror = null;
      image.removeAttribute('src');
    };
  }).pipe(timeout({ first: 15000, with: () => of(false) }));
}

function scanFiles(items: CatalogIssueDto[]) {
  const files = new Map<string, Set<Flyer>>();
  for (const item of items) {
    if (item.kind !== 'flyer') continue;
    for (const original of item.paths ?? []) {
      const scan = flyerImage({ original }, 'small');
      if (!scan?.fallback) continue;
      const owners = files.get(scan.src) ?? new Set<Flyer>();
      owners.add(item);
      files.set(scan.src, owners);
    }
  }
  return files;
}

@Service({ autoProvided: false })
export class MiniAuditService {
  private readonly api = inject(CatalogAuditApiService);
  private work?: Subscription;
  readonly results = signal<Flyer[]>([]);
  readonly state = signal<'idle' | 'loading' | 'checking' | 'done' | 'stopped' | 'error'>('idle');
  readonly running = computed(() => this.state() === 'loading' || this.state() === 'checking');
  readonly checked = signal(0);
  readonly total = signal(0);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  stop() {
    if (!this.running()) return;
    this.work?.unsubscribe();
    this.state.set('stopped');
  }

  reset() {
    this.stop();
    this.state.set('idle');
    this.total.set(0);
    this.results.set([]);
  }

  start(year: number) {
    this.reset();
    this.check(this.api.scans(year).pipe(map((page) => page.data)));
  }

  recheck(flyer: StoredFlyerDto, year: string) {
    const item: Flyer = {
      kind: 'flyer',
      _id: flyer._id,
      name: flyer.sortName,
      date: flyer.sortDate,
      paths: flyer.images.map((image) => image.original),
    };
    this.results.update((rows) => rows.filter((row) => row._id !== item._id));
    if (item.date.startsWith(year + '-')) this.check(of([item]), this.state() === 'stopped');
  }

  private check(source: Observable<CatalogIssueDto[]>, partial = false) {
    this.checked.set(0);
    this.total.set(0);
    this.state.set('loading');
    this.work = source
      .pipe(
        switchMap((items) => {
          const files = scanFiles(items);
          this.total.set(files.size);
          this.state.set('checking');
          return from(files).pipe(
            mergeMap(([url, owners]) => available(url).pipe(map((ok) => ({ url, owners, ok }))), 4)
          );
        })
      )
      .subscribe({
        next: ({ url, owners, ok }) => {
          this.checked.update((count) => count + 1);
          if (ok) return;
          this.results.update((rows) => {
            const next = [...rows];
            for (const item of owners) {
              const index = next.findIndex((row) => row._id === item._id);
              if (index < 0) next.push({ ...item, paths: [url] });
              else next[index] = { ...item, paths: [...(next[index].paths ?? []), url] };
            }
            return next;
          });
        },
        error: () => this.state.set('error'),
        complete: () => this.state.set(partial ? 'stopped' : 'done'),
      });
  }
}
