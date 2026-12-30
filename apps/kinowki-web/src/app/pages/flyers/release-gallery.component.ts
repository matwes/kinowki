import { I18nPluralPipe } from '@angular/common';
import { Component, computed, DOCUMENT, inject, input, output } from '@angular/core';
import { Dialog } from '@openng/optimus-ui/dialog';

import type { FlyerReleaseDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { ReleaseApiService } from '../../core/api';
import { DistributorLinksComponent } from '../../shared/components/distributor-links.component';
import { ListErrorComponent, listState } from '../../shared/list';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';
import { flyerLabels } from '../../shared/utils/catalog-labels';
import { updateFlyer } from '../../shared/utils/flyer-updates';
import { FlyerGalleryComponent } from '../film/flyer-gallery.component';
import { FlyerDialogService } from './flyer-dialog';

@Component({
  selector: 'app-release-gallery',
  imports: [
    Dialog,
    DistributorLinksComponent,
    FlyerGalleryComponent,
    I18nPluralPipe,
    ListErrorComponent,
    ReleaseDatePipe,
  ],
  templateUrl: './release-gallery.component.html',
  styleUrl: './release-gallery.component.sass',
})
export class ReleaseGalleryComponent {
  private readonly trigger = inject(DOCUMENT).activeElement;
  private readonly api = inject(ReleaseApiService);
  readonly release = input.required<FlyerReleaseDto>();
  readonly flyerId = input.required<string>();
  readonly closed = output<void>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly flyerLabels = flyerLabels;
  readonly flyers = listState(() => this.api.getFlyers(this.release()._id), updateFlyer);
  readonly editions = computed(() => {
    const selected = this.flyerId();
    const items = this.flyers.state().data.map((flyer) => ({ flyer, releases: [] }));
    const index = items.findIndex(({ flyer }) => flyer._id === selected);
    if (index > 0) items.unshift(...items.splice(index, 1));
    return items;
  });

  constructor() {
    inject(FlyerDialogService).onSaved(this.flyers.reload);
  }

  close() {
    this.closed.emit();
    if (this.trigger instanceof HTMLElement) this.trigger.focus({ preventScroll: true });
  }

  saved(change: SavedFlyerStatusDto) {
    this.flyers.saved(change);
    this.statusChanged.emit(change);
  }
}
