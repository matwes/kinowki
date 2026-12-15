import { DestroyRef, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { SavedFlyerStatusDto } from '@kinowki/shared';
import { apiErrorMessage } from '../../../core/errors/api-error';
import { injectSubmission } from '../../dialogs/submission';

export type FlyerStatusSubmission = ReturnType<typeof flyerStatusSubmission>;

export function flyerStatusSubmission(saved: (change: SavedFlyerStatusDto) => void, destroyRef: DestroyRef) {
  const { saving, error, submit } = injectSubmission<SavedFlyerStatusDto>(
    (error) => apiErrorMessage(error, 'Nie udało się zapisać statusu.'),
    destroyRef
  );
  return {
    saving,
    error,
    submit: (request: Observable<SavedFlyerStatusDto>, close: () => void) =>
      submit(request, (change) => {
        saved(change);
        close();
      }),
  };
}

// A local filter can destroy and recreate a card while its write is in flight.
// Keep the request, its lock and any failure on the page, keyed by flyer.
export function flyerStatusSubmissions(saved: (change: SavedFlyerStatusDto) => void) {
  const destroyRef = inject(DestroyRef);
  const submissions = new Map<string, FlyerStatusSubmission>();
  return (id: string) => {
    let submission = submissions.get(id);
    if (!submission) {
      submission = flyerStatusSubmission(saved, destroyRef);
      submissions.set(id, submission);
    }
    return submission;
  };
}
