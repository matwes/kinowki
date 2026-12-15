import { Component, computed, DestroyRef, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { OpenngIcons } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConnectedOverlayScrollHandler } from '@openng/optimus-ui/dom';
import { Popover } from '@openng/optimus-ui/popover';
import { SelectButtonModule } from '@openng/optimus-ui/selectbutton';
import { TextareaModule } from '@openng/optimus-ui/textarea';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { type FlyerDisplayDto, type SavedFlyerStatusDto, UserFlyerStatus } from '@kinowki/shared';

import { UserFlyerApiService } from '../../../core/api';
import { apiErrorMessage } from '../../../core/errors/api-error';
import { injectSubmission } from '../../dialogs/submission';
import { getClassForStatus } from '../../utils/user-status-color';
import { statusChange } from './status-change';

const options = [
  { icon: OpenngIcons.CHECK, value: UserFlyerStatus.HAVE, tooltip: 'Mam w kolekcji' },
  { icon: OpenngIcons.ARROW_RIGHT_ARROW_LEFT, value: UserFlyerStatus.TRADE, tooltip: 'Mam na wymianę' },
  { icon: OpenngIcons.SEARCH, value: UserFlyerStatus.WANT, tooltip: 'Szukam' },
  { icon: OpenngIcons.BAN, value: UserFlyerStatus.UNWANTED, tooltip: 'Nie jestem zainteresowany' },
];

@Component({
  selector: 'app-user-flyer-status-button',
  templateUrl: './user-flyer-status-button.component.html',
  styleUrl: './user-flyer-status-button.component.sass',
  imports: [ButtonModule, Popover, ReactiveFormsModule, SelectButtonModule, TextareaModule, TooltipModule],
  host: { '[class.visible]': 'visible()' },
})
export class UserFlyerStatusButtonComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(UserFlyerApiService);
  private readonly panel = viewChild.required(Popover);
  private scroll?: ConnectedOverlayScrollHandler;

  readonly flyer = input.required<FlyerDisplayDto>();
  readonly small = input(false);
  readonly statusChanged = output<SavedFlyerStatusDto>();
  readonly visible = signal(false);
  readonly submission = injectSubmission<SavedFlyerStatusDto>((error) =>
    apiErrorMessage(error, 'Nie udało się zapisać statusu.')
  );
  readonly form = this.fb.group({
    status: this.fb.control<UserFlyerStatus | null>(null),
    note: '',
  });
  readonly userFlyerStatuses = options;
  readonly buttonIcon = computed(
    () => options.find(({ value }) => value === this.flyer().userFlyer?.status)?.icon ?? OpenngIcons.PLUS
  );
  readonly buttonClass = computed(() => getClassForStatus(this.flyer().userFlyer?.status, true));

  constructor() {
    effect(() => this.reset());
    inject(DestroyRef).onDestroy(() => this.scroll?.destroy());
  }

  show() {
    const panel = this.panel();
    this.visible.set(true);
    // Keep an unfinished note open on scroll instead of dismissing the popover.
    panel.unbindScrollListener();
    this.scroll?.destroy();
    this.scroll = new ConnectedOverlayScrollHandler(panel.target, () => panel.align());
    this.scroll.bindScrollListener();
  }

  hide() {
    this.scroll?.destroy();
    this.scroll = undefined;
    this.visible.set(false);
    this.reset();
  }

  save() {
    if (this.submission.saving()) return;
    const { status, note } = this.form.getRawValue();
    const change = statusChange(this.flyer(), status, note);
    if (!change) {
      this.panel().hide();
      return;
    }
    const request = 'id' in change ? this.api.update(change.id, change.input) : this.api.create(change.input);
    this.submission.submit(request, (saved) => {
      this.statusChanged.emit(saved);
      this.panel().hide();
    });
  }

  private reset() {
    const { userFlyer } = this.flyer();
    this.form.reset({ status: userFlyer?.status ?? null, note: userFlyer?.note ?? '' });
    this.submission.error.set('');
  }
}
