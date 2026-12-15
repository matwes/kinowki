import { Component, input, linkedSignal, output } from '@angular/core';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { OpenngIcons } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { SelectButtonModule } from '@openng/optimus-ui/selectbutton';
import { TextareaModule } from '@openng/optimus-ui/textarea';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { type ViewerFlyerStatusDto, UserFlyerStatus } from '@kinowki/shared';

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
    tooltip: 'Nie jestem zainteresowany',
  },
];

export interface StatusDraft {
  status: UserFlyerStatus | null;
  note: string;
}

@Component({
  selector: 'app-status-editor',
  templateUrl: './status-editor.component.html',
  imports: [ButtonModule, FormField, FormRoot, SelectButtonModule, TextareaModule, TooltipModule],
})
export class StatusEditorComponent {
  readonly userFlyer = input<ViewerFlyerStatusDto>();
  readonly saving = input.required<boolean>();
  readonly error = input.required<string>();
  readonly save = output<StatusDraft>();
  readonly options = statusOptions;
  private readonly draft = linkedSignal<StatusDraft>(() => ({
    status: this.userFlyer()?.status ?? null,
    note: this.userFlyer()?.note ?? '',
  }));
  readonly fields = form(this.draft, {
    submission: { action: async () => this.save.emit(this.draft()) },
  });
}
