import { firstValueFrom, of, Subject, throwError } from 'rxjs';

import type { PageResponseDto } from '@kinowki/shared';

import { allPages, queryParams } from './pagination';

describe('API pagination', () => {
  it('encodes the film query as expected by the API without empty or omitted filters', () => {
    expect(queryParams({ first: 0, rows: 20, genres: [3, 5], title: 'Żółty & błękitny', letter: undefined })).toEqual({
      first: 0,
      rows: 20,
      genres: '3,5',
      title: 'Żółty & błękitny',
    });
    expect(queryParams({ first: 10, rows: 10, name: ' ', genres: [] })).toEqual({ first: 10, rows: 10 });
  });

  it('continues from the actual response length and isolates subscriptions', async () => {
    const load = jest.fn(({ first }: { first: number }) => of({ data: [first], totalRecords: 52, message: '' }));
    const result = allPages(load, 50);
    expect(await firstValueFrom(result)).toMatchObject({ data: [50, 51], totalRecords: 52 });
    expect(await firstValueFrom(result)).toMatchObject({ data: [50, 51] });
    expect(load).toHaveBeenCalledWith({ first: 51, rows: 100 });
  });

  it('stops at an empty page even if the collection changed during pagination', async () => {
    const load = jest.fn(() => of({ data: [], totalRecords: 100, message: '' }));
    expect((await firstValueFrom(allPages(load))).data).toEqual([]);
  });

  it('does not present a partial result when a later request fails', async () => {
    const failure = new Error('offline');
    const pages = allPages(({ first }) =>
      first ? throwError(() => failure) : of({ data: [1], totalRecords: 2, message: '' })
    );
    await expect(firstValueFrom(pages)).rejects.toBe(failure);
  });

  it('cancels the current request on unsubscribe', () => {
    const page = new Subject<PageResponseDto<number>>();
    const subscription = allPages(() => page).subscribe();
    subscription.unsubscribe();
    expect(page.observed).toBe(false);
  });
});
