import { inject } from '@angular/core';
import { DynamicDialogRef } from '@openng/optimus-ui/dynamicdialog';
import type { Observable } from 'rxjs';

import type { ApiErrorCode } from '@kinowki/shared';
import { apiErrorMessage } from '../core/errors/api-error';
import { injectSubmission } from '../shared/dialogs/submission';

export interface EmailLinkRequest {
  type: 'forgot-password' | 'resend-activation';
  email: string;
}

export type LoginAction = 'register' | EmailLinkRequest;

export function injectAuthForm(fallback: string, messages?: Partial<Record<ApiErrorCode, string>>) {
  const ref = inject(DynamicDialogRef);
  const { saving, error, submit } = injectSubmission((reason) => apiErrorMessage(reason, fallback, messages));

  function close(action?: LoginAction) {
    if (!saving()) ref.close(action);
  }

  function save(request: Observable<unknown>) {
    return submit(request, () => ref.close(true));
  }

  return { close, save, saving, error };
}
