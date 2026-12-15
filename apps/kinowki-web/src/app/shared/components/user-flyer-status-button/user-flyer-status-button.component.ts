import { Component, computed, DestroyRef, inject, input, output, viewChild } from '@angular/core';
import { OpenngIcons } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConnectedOverlayScrollHandler } from '@openng/optimus-ui/dom';
import { Popover } from '@openng/optimus-ui/popover';

import type { FlyerDisplayDto, SavedFlyerStatusDto } from '@kinowki/shared';

import { UserFlyerApiService } from '../../../core/api';
import { apiErrorMessage } from '../../../core/errors/api-error';
import { injectSubmission } from '../../dialogs/submission';
import { getClassForStatus } from '../../utils/user-status-color';
import { flyerPopover } from '../flyer-popover';
import { statusChange } from './status-change';
import { type StatusDraft, StatusEditorComponent, statusOptions } from './status-editor.component';

@Component({
  selector: 'app-user-flyer-status-button',
  templateUrl: './user-flyer-status-button.component.html',
  styleUrl: './user-flyer-status-button.component.sass',
  imports: [ButtonModule, Popover, StatusEditorComponent],
  host: { '[class.visible]': 'popover.visible()' },
})
export class UserFlyerStatusButtonComponent {
  private readonly api = inject(UserFlyerApiService);
  private readonly panel = viewChild(Popover);
  private scroll?: ConnectedOverlayScrollHandler;

  readonly flyer = input.required<FlyerDisplayDto>();
  readonly small = input(false);
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly popover = flyerPopover(this.panel);
  readonly submission = injectSubmission<SavedFlyerStatusDto>((error) =>
    apiErrorMessage(error, 'Nie udało się zapisać statusu.')
  );
  readonly buttonIcon = computed(
    () => statusOptions.find(({ value }) => value === this.flyer().userFlyer?.status)?.icon ?? OpenngIcons.PLUS
  );
  readonly buttonClass = computed(() => getClassForStatus(this.flyer().userFlyer?.status, true));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.scroll?.destroy());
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
    this.submission.error.set('');
  }

  save({ status, note }: StatusDraft) {
    if (this.submission.saving()) return;
    const change = statusChange(this.flyer(), status, note);
    if (!change) {
      this.panel()?.hide();
      return;
    }
    const request = 'id' in change ? this.api.update(change.id, change.input) : this.api.create(change.input);
    this.submission.submit(request, (saved) => {
      this.statusChanged.emit(saved);
      this.panel()?.hide();
    });
  }
}
