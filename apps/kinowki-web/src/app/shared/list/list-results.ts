import { catchError, map, type Observable, of, startWith, switchMap } from 'rxjs';

import type { PageDto } from '@kinowki/shared';
import { apiErrorMessage } from '../../core/errors/api-error';

export interface ListResult<T> extends PageDto<T> {
  loading: boolean;
  error: string | null;
}

// Catch errors inside the request so that future searches and retries keep working.
export function listResults<T>(requests: Observable<Observable<PageDto<T>>>): Observable<ListResult<T>> {
  const pending: ListResult<T> = { data: [], totalRecords: 0, error: null, loading: true };
  return requests.pipe(
    switchMap((page) =>
      page.pipe(
        map(({ data, totalRecords }) => ({ data, totalRecords, error: null, loading: false })),
        startWith(pending),
        catchError((error: unknown) =>
          of({ ...pending, loading: false, error: apiErrorMessage(error, 'Nie udało się pobrać danych.') })
        )
      )
    ),
    startWith(pending)
  );
}
