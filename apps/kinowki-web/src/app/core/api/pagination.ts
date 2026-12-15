import { defer, EMPTY, expand, reduce, type Observable } from 'rxjs';

import type { PageParams, PageResponseDto } from '@kinowki/shared';

export function queryParams<T extends PageParams>(query: T) {
  const params: Record<string, string | number> = {};
  const entries: [string, unknown][] = Object.entries(query);
  for (const [key, value] of entries) {
    if (typeof value === 'number' || (typeof value === 'string' && value.trim())) params[key] = value;
    if (Array.isArray(value) && value.length) params[key] = value.join(',');
  }
  return params;
}

// The server may return a different page size, so advance by the actual response length.
export function allPages<T>(load: (page: PageParams) => Observable<PageResponseDto<T>>, first = 0) {
  return defer(() => {
    let offset = first;
    const next = () => load({ first: offset, rows: 100 });
    return next().pipe(
      expand(({ data, totalRecords }) => {
        offset += data.length;
        return data.length && offset < totalRecords ? next() : EMPTY;
      }, 1),
      reduce(
        (result, page) => {
          result.data.push(...page.data);
          return { ...page, data: result.data };
        },
        { message: '', data: [] as T[], totalRecords: 0 }
      )
    );
  });
}
