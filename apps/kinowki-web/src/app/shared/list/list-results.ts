import type { ResourceSnapshot } from '@angular/core';
import type { PageDto } from '@kinowki/shared';
import { apiErrorMessage } from '../../core/errors/api-error';

export function listResult<T>(snapshot: ResourceSnapshot<PageDto<T> | undefined>) {
  const page = snapshot.status === 'error' ? undefined : snapshot.value;
  return {
    data: page?.data ?? [],
    totalRecords: page?.totalRecords ?? 0,
    loading: snapshot.status === 'loading' || snapshot.status === 'reloading',
    error: snapshot.status === 'error' ? apiErrorMessage(snapshot.error, 'Nie udało się pobrać danych.') : null,
  };
}
