import { Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';

import { FlyerApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { FlyerTileComponent, type TileSize } from '../../shared/components/flyer-tile/flyer-tile.component';
import { flyerStatusSubmissions } from '../../shared/components/user-flyer-status-button';
import { ListErrorComponent, listState, queryRoute, ScrollHeaderDirective } from '../../shared/list';
import { updateFlyer } from '../../shared/utils/flyer-updates';
import { FlyerDialogService } from '../flyers/flyer-dialog';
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
  providers: [DialogService, FlyerDialogService],
  selector: 'app-collection',
  templateUrl: './collection.component.html',
  styleUrl: './collection.component.sass',
  imports: [ScrollHeaderDirective, FlyerTileComponent, CollectionHeaderComponent, ListErrorComponent],
})
export class CollectionComponent {
  private readonly api = inject(FlyerApiService);
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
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

  constructor() {
    inject(FlyerDialogService).onSaved(this.collection.reload);
    effect(() => {
      this.route.query();
      this.viewport().nativeElement.scrollTop = 0;
    });
  }

  resize(size: TileSize) {
    this.size.set(size);
    savePreference(this.sizeKey, size);
  }

  changeQuery(patch: Partial<CollectionQuery>) {
    if (patch.sort) savePreference(this.sortKey, patch.sort);
    this.route.change(patch);
  }

  reset() {
    this.route.change({ title: '', month: 0, status: 'all' });
  }
}
