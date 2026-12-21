import { inject, type Type } from '@angular/core';
import { type DialogService, DynamicDialogConfig, DynamicDialogRef } from '@openng/optimus-ui/dynamicdialog';
import { defer, EMPTY, filter, map, type Observable, take, takeUntil, tap } from 'rxjs';

import { apiErrorMessage } from '../../core/errors/api-error';
import { injectSubmission } from './submission';

type CatalogForm<T, Result = unknown> = ReturnType<typeof injectCatalogForm<T, Result>>;

export function openCatalogDialog<T, Result>(
  dialogs: DialogService,
  component: Type<{ readonly dialog: CatalogForm<T, Result> }>,
  options: Pick<DynamicDialogConfig, 'width' | 'breakpoints' | 'header'> & { data: NoInfer<T> }
): Observable<Result> {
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
      filter((response: { result: Result } | undefined) => response != null),
      map(({ result }) => result)
    );
  });
}

export function injectCatalogForm<T, Result = unknown>() {
  const { data } = inject<DynamicDialogConfig<T>>(DynamicDialogConfig);
  if (!data) throw new Error('Missing catalog dialog data');
  const ref = inject(DynamicDialogRef);
  const { saving, error, submit } = injectSubmission<Result>((reason) =>
    apiErrorMessage(reason, 'Nie udało się zapisać zmian. Spróbuj ponownie.')
  );

  function save(request: Observable<Result>) {
    return submit(request, (result) => ref.close({ result }));
  }

  function cancel() {
    if (!saving()) ref.close();
  }

  return { data, saving, error, save, cancel };
}

export type CatalogFormActions = Pick<CatalogForm<unknown>, 'saving' | 'error' | 'cancel'>;
