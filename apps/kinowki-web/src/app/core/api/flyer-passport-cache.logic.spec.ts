import { firstValueFrom, of, Subject, throwError } from 'rxjs';

import type { FlyerPassportDto } from '@kinowki/shared';
import { apiUrl } from './api-url';
import { changesFlyerPassport, FlyerPassportCache } from './flyer-passport-cache';

const first: FlyerPassportDto = { _id: 'a', releases: [], tags: [], kind: 1 };

describe('Flyer passport cache', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts on demand, shares a pending request across tiles and reuses it after closing', async () => {
    const cache = new FlyerPassportCache();
    const response = new Subject<FlyerPassportDto>();
    const load = jest.fn(() => response);
    const passport = cache.get(first._id, load);
    expect(load).not.toHaveBeenCalled();

    passport.subscribe().unsubscribe();
    const reopened = firstValueFrom(cache.get(first._id, load));
    const otherTile = firstValueFrom(passport);
    response.next(first);
    response.complete();
    expect(await reopened).toBe(first);
    expect(await otherTile).toBe(first);
    expect(await firstValueFrom(passport)).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('keeps flyers separate and expires entries five minutes after the response', async () => {
    jest.useFakeTimers();
    const cache = new FlyerPassportCache();
    const second = { ...first, _id: 'b' };
    const updated = { ...first, note: 'new' };
    const pending = new Subject<FlyerPassportDto>();
    const original = firstValueFrom(cache.get(first._id, () => pending));
    jest.advanceTimersByTime(1_000);
    pending.next(first);
    pending.complete();
    expect(await original).toBe(first);
    expect(await firstValueFrom(cache.get(second._id, () => of(second)))).toBe(second);

    const get = () => firstValueFrom(cache.get(first._id, () => of(updated)));
    jest.advanceTimersByTime(299_999);
    expect(await get()).toBe(first);
    jest.advanceTimersByTime(1);
    expect(await get()).toBe(updated);
  });

  it('allows immediate retry after an error', async () => {
    const cache = new FlyerPassportCache();
    const error = new Error('offline');
    await expect(firstValueFrom(cache.get(first._id, () => throwError(() => error)))).rejects.toBe(error);
    expect(await firstValueFrom(cache.get(first._id, () => of(first)))).toBe(first);
  });

  it('keeps the refreshed result when an older request settles after invalidation', async () => {
    const cache = new FlyerPassportCache();
    const pending = new Subject<FlyerPassportDto>();
    const oldRequest = firstValueFrom(cache.get(first._id, () => pending));
    cache.clear();
    const updated = { ...first, size: 'd'.repeat(24) };
    expect(await firstValueFrom(cache.get(first._id, () => of(updated)))).toBe(updated);
    pending.next(first);
    pending.complete();
    await oldRequest;
    expect(await firstValueFrom(cache.get(first._id, () => of(first)))).toBe(updated);
  });
});

describe('Flyer passport dependencies', () => {
  it.each(['flyer', 'film', 'release', 'distributor', 'tag'])('recognizes writes to %s', (resource) => {
    expect(changesFlyerPassport('POST', apiUrl(resource))).toBe(true);
    expect(changesFlyerPassport('PUT', apiUrl(resource + '/id'))).toBe(true);
    expect(changesFlyerPassport('DELETE', apiUrl(resource + '/id'))).toBe(true);
    expect(changesFlyerPassport('GET', apiUrl(resource))).toBe(false);
  });

  it('ignores status and unrelated writes', () => {
    expect(changesFlyerPassport('PUT', apiUrl('user-flyer/id'))).toBe(false);
    expect(changesFlyerPassport('POST', apiUrl('film-group'))).toBe(false);
    expect(changesFlyerPassport('PUT', '/flyer/id')).toBe(false);
  });
});
