import { Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';

import { FlyerApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { FlyerTileComponent, type TileSize } from '../../shared/components/flyer-tile/flyer-tile.component';
import { flyerStatusSubmissions } from '../../shared/components/user-flyer-status-button';
import { ListErrorComponent, listState, queryRoute } from '../../shared/list';
import { updateFlyer } from '../../shared/utils/flyer-updates';
import {
  type CollectionQuery,
  collectionStats,
  filterCollection,
  readCollection,
  sortCollection,
  writeCollection,
} from './collection';
import { CollectionHeaderComponent } from './collection-header.component';

function readPreference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The selection still applies when browser storage is disabled.
  }
}

@Component({
  selector: 'app-collection',
  templateUrl: './collection.component.html',
  styleUrl: './collection.component.sass',
  imports: [FlyerTileComponent, CollectionHeaderComponent, ListErrorComponent],
})
export class CollectionComponent {
  private readonly api = inject(FlyerApiService);
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private readonly header = viewChild.required('header', { read: ElementRef<HTMLElement> });
  private readonly mobile = matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)');
  private readonly userId = inject(SessionService).userId();
  private readonly sortKey = 'collection-sort:' + this.userId;
  private readonly sizeKey = 'collection-density:' + this.userId;
  readonly route = queryRoute((params) => readCollection(params, readPreference(this.sortKey)), writeCollection, 200);
  private readonly year = computed(() => this.route.query().year);
  readonly collection = listState(() => this.api.getCollection(this.year()), updateFlyer);
  readonly statusFor = flyerStatusSubmissions(this.collection.saved);
  readonly stats = computed(() => collectionStats(this.collection.state().data));
  private readonly sort = computed(() => this.route.query().sort);
  private readonly sorted = computed(() => sortCollection(this.collection.state().data, this.sort()));
  readonly results = computed(() => filterCollection(this.sorted(), this.route.query()));
  readonly size = signal<TileSize>(readPreference(this.sizeKey) === 'small' ? 'small' : 'medium');
  readonly collapsed = signal(false);

  constructor() {
    effect(() => {
      this.route.query();
      this.previous = 0;
      this.viewport().nativeElement.scrollTop = 0;
      this.collapsed.set(false);
    });
    effect((cleanup) => {
      const viewport = this.viewport().nativeElement;
      const scroll = fromEvent(viewport, 'scroll').subscribe(() => this.scroll(viewport.scrollTop));
      cleanup(() => scroll.unsubscribe());
    });
    fromEvent(this.mobile, 'change')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.collapsed.set(false));
  }

  resize(size: TileSize) {
    this.size.set(size);
    savePreference(this.sizeKey, size);
  }

  changeQuery(patch: Partial<CollectionQuery>) {
    if (patch.sort) savePreference(this.sortKey, patch.sort);
    this.route.change(patch);
  }

  private previous = 0;

  private scroll(top: number) {
    if (!this.mobile.matches) return;
    if (top > 0 && Math.abs(top - this.previous) < 12) return;
    this.collapsed.set(top > this.previous && top >= this.header().nativeElement.offsetHeight);
    this.previous = Math.max(0, top);
  }

  reset() {
    this.route.change({ title: '', month: 0, status: 'all' });
  }
}
