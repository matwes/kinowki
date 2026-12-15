import { Component, computed, DestroyRef, inject, input, output, viewChild } from '@angular/core';
import { OpenngIcons } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConnectedOverlayScrollHandler } from '@openng/optimus-ui/dom';
import { Popover } from '@openng/optimus-ui/popover';

import type { SavedFlyerStatusDto, UserFlyerStatus } from '@kinowki/shared';

import { UserFlyerApiService } from '../../../core/api';
import { getClassForStatus } from '../../utils/user-status-color';
import { flyerPopover } from '../flyer-popover';
import { statusChange, type StatusFlyer } from './status-change';
import { flyerStatusSubmission, type FlyerStatusSubmission } from './status-submission';
import { type StatusDraft, StatusEditorComponent, statusOptions } from './status-editor.component';

@Component({
  selector: 'app-user-flyer-status-button',
  templateUrl: './user-flyer-status-button.component.html',
  styleUrl: './user-flyer-status-button.component.sass',
  imports: [ButtonModule, Popover, StatusEditorComponent],
  host: { '[class.visible]': 'popover.visible()' },
})
export class UserFlyerStatusButtonComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(UserFlyerApiService);
  private readonly panel = viewChild(Popover);
  private scroll?: ConnectedOverlayScrollHandler;

  readonly flyer = input.required<StatusFlyer>();
  readonly small = input(false);
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly popover = flyerPopover(this.panel);
  readonly submission = input<FlyerStatusSubmission>();
  readonly current = computed(
    () => this.submission() ?? flyerStatusSubmission((saved) => this.statusChanged.emit(saved), this.destroyRef)
  );
  readonly buttonIcon = computed(
    () => statusOptions.find(({ value }) => value === this.flyer().userFlyer?.status)?.icon ?? OpenngIcons.PLUS
  );
  readonly buttonClass = computed(() => getClassForStatus(this.flyer().userFlyer?.status, true));

  constructor() {
    this.destroyRef.onDestroy(() => this.scroll?.destroy());
  }

  keepOpenOnScroll(panel: Popover) {
    panel.unbindScrollListener();
    this.scroll?.destroy();
    this.scroll = new ConnectedOverlayScrollHandler(panel.target, () => panel.align());
    this.scroll.bindScrollListener();
  }

  hide() {
    this.scroll?.destroy();
    this.scroll = undefined;
    this.popover.visible.set(false);
    this.current().error.set('');
  }

  quickSave(status: UserFlyerStatus) {
    if (!this.popover.visible()) this.submit(status);
  }

  save({ status, note }: StatusDraft) {
    this.submit(status, note);
  }

  private submit(status: UserFlyerStatus | null, note?: string) {
    if (this.current().saving()) return;
    const change = statusChange(this.flyer(), status, note);
    if (!change) {
      this.panel()?.hide();
      return;
    }
    const request = 'id' in change ? this.api.update(change.id, change.input) : this.api.create(change.input);
    this.current().submit(request, () => {
      if (!this.destroyRef.destroyed) this.panel()?.hide();
    });
  }
}
