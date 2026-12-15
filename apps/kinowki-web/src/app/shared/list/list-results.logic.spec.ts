import { of, type Observable, Subject, throwError } from 'rxjs';

import type { PageDto } from '@kinowki/shared';
import { listResults, type ListResult } from './list-results';

describe('List requests', () => {
  it('discards late responses and lets the user retry a failed page', () => {
    const requests = new Subject<Observable<PageDto<string>>>();
    const slow = new Subject<PageDto<string>>();
    const results: ListResult<string>[] = [];
    const subscription = listResults(requests).subscribe((page) => results.push(page));

    requests.next(slow);
    requests.next(throwError(() => ({ status: 503 })));
    slow.next({ data: ['stale'], totalRecords: 1 });
    expect(results.at(-1)).toMatchObject({ loading: false, data: [], error: expect.any(String) });
    expect(results.some((page) => page.data.includes('stale'))).toBe(false);

    requests.next(of({ data: ['current'], totalRecords: 31 }));
    expect(results.at(-1)).toEqual({ loading: false, data: ['current'], totalRecords: 31, error: null });
    subscription.unsubscribe();
  });
});
