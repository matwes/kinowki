import { inject, type Type } from '@angular/core';
import { type DialogService, DynamicDialogConfig, DynamicDialogRef } from '@openng/optimus-ui/dynamicdialog';
import { defer, EMPTY, filter, type Observable, take, takeUntil, tap } from 'rxjs';

import { apiErrorMessage } from '../../core/errors/api-error';
import { injectSubmission } from './submission';

type CatalogForm<T> = ReturnType<typeof injectCatalogForm<T>>;

export function openCatalogDialog<T>(
  dialogs: DialogService,
  component: Type<{ readonly dialog: CatalogForm<T> }>,
  options: Pick<DynamicDialogConfig, 'width' | 'breakpoints' | 'header'> & { data: NoInfer<T> }
): Observable<true> {
  return defer(() => {
    const ref = dialogs.open(component, {
      ...options,
      modal: true,
      closable: false,
      closeOnEscape: false,
      dismissableMask: false,
    });
    if (!ref) return EMPTY;
    return ref.onClose.pipe(
      take(1),
      takeUntil(ref.onDestroy),
      tap({ unsubscribe: () => ref.destroy() }),
      filter((result: unknown): result is true => result === true)
    );
  });
}

export function injectCatalogForm<T>() {
  const { data } = inject<DynamicDialogConfig<T>>(DynamicDialogConfig);
  if (!data) throw new Error('Missing catalog dialog data');
  const ref = inject(DynamicDialogRef);
  const { saving, error, submit } = injectSubmission((reason) =>
    apiErrorMessage(reason, 'Nie udało się zapisać zmian. Spróbuj ponownie.')
  );

  function save(request: Observable<unknown>) {
    return submit(request, () => ref.close(true));
  }

  function cancel() {
    if (!saving()) ref.close();
  }

  return { data, saving, error, save, cancel };
}

export type CatalogFormActions = Pick<CatalogForm<unknown>, 'saving' | 'error' | 'cancel'>;
