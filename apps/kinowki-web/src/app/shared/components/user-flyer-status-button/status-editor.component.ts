import { Component, inject, input, linkedSignal, output } from '@angular/core';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { OpenngIcons } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CheckboxModule } from '@openng/optimus-ui/checkbox';
import { Popover } from '@openng/optimus-ui/popover';
import { SelectButtonModule } from '@openng/optimus-ui/selectbutton';
import { TextareaModule } from '@openng/optimus-ui/textarea';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { type ViewerFlyerStatusDto, UserFlyerStatus } from '@kinowki/shared';

import { alignFlyerPopoverOnResize } from '../flyer-popover';

export const statusOptions = [
  { icon: OpenngIcons.CHECK, value: UserFlyerStatus.HAVE, key: 'status-have', tooltip: 'Mam w kolekcji' },
  {
    icon: OpenngIcons.ARROW_RIGHT_ARROW_LEFT,
    value: UserFlyerStatus.TRADE,
    key: 'status-trade',
    tooltip: 'Mam na wymianę',
  },
  { icon: OpenngIcons.SEARCH, value: UserFlyerStatus.WANT, key: 'status-want', tooltip: 'Szukam' },
  {
    icon: OpenngIcons.BAN,
    value: UserFlyerStatus.UNWANTED,
    key: 'status-unwanted',
    tooltip: 'Nie interesuje mnie',
  },
];

export interface StatusDraft {
  status: UserFlyerStatus | null;
  inCollection: boolean;
  note: string;
}

@Component({
  selector: 'app-status-editor',
  host: { class: 'block' },
  templateUrl: './status-editor.component.html',
  imports: [ButtonModule, CheckboxModule, FormField, FormRoot, SelectButtonModule, TextareaModule, TooltipModule],
})
export class StatusEditorComponent {
  readonly userFlyer = input<ViewerFlyerStatusDto>();
  readonly saving = input.required<boolean>();
  readonly error = input.required<string>();
  readonly save = output<StatusDraft>();
  readonly options = statusOptions;
  readonly trade = UserFlyerStatus.TRADE;
  private readonly draft = linkedSignal<StatusDraft>(() => ({
    status: this.userFlyer()?.status ?? null,
    inCollection: this.userFlyer()?.inCollection !== false,
    note: this.userFlyer()?.note ?? '',
  }));
  readonly fields = form(this.draft, {
    submission: { action: async () => this.save.emit(this.draft()) },
  });

  constructor() {
    alignFlyerPopoverOnResize(inject(Popover));
  }
}
