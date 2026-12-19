import type { ParamMap } from '@angular/router';

import type { NamedQueryDto, PageParams } from '@kinowki/shared';

export type QueryParams = Pick<ParamMap, 'get'>;
export type SearchParams = Record<string, string | number | undefined>;

export type Activity = 'active' | 'archive' | 'all';

export function readActivity(params: QueryParams): Activity {
  const value = params.get('aktywnosc');
  return value === 'archive' || value === 'all' ? value : 'active';
}

export function writeActivity(activity: Activity) {
  return activity === 'active' ? undefined : activity;
}

export function offset(value: string | null) {
  const first = Number(value);
  return Number.isInteger(first) && first >= 0 && first <= 1_000_000 ? first : 0;
}

export function searchText(value: string | null) {
  return value?.trim().slice(0, 250) || undefined;
}

export function objectId(value: string | null) {
  return value && /^[a-f\d]{24}$/i.test(value) ? value : undefined;
}

export function readNamedQuery(params: QueryParams): NamedQueryDto {
  return { first: offset(params.get('p')), rows: 10, name: searchText(params.get('nazwa')) };
}

export function writeNamedQuery({ first, name }: NamedQueryDto) {
  return { p: first, nazwa: name || undefined };
}

// The last item on the current page may have been deleted, even by a different user.
export function validFirst({ first, rows }: PageParams, totalRecords: number) {
  return first < totalRecords ? first : Math.max(0, Math.ceil(totalRecords / rows) - 1) * rows;
}
