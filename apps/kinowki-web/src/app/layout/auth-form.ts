import { inject } from '@angular/core';
import { DynamicDialogRef } from '@openng/optimus-ui/dynamicdialog';
import type { Observable } from 'rxjs';

import type { ApiErrorCode } from '@kinowki/shared';
import { apiErrorMessage } from '../core/errors/api-error';
import { injectSubmission } from '../shared/dialogs/submission';

type LoginAction = 'register' | 'forgot-password';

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
