import { UserFlyerFilter } from '@kinowki/shared';

import { isMatch, readExchangePage } from './exchange-query';

describe('Exchange URLs', () => {
  const user = '1'.repeat(24);

  it('preserves personal matches and the offset on a deep link', () => {
    const page = readExchangePage(new URLSearchParams({ uzytkownik: user, status: 'want-match', p: '40' }));
    expect(page).toEqual({ selection: { user, state: UserFlyerFilter.WANT_MATCH }, first: 40 });
    expect(isMatch(UserFlyerFilter.TRADE_MATCH)).toBe(true);
    expect(isMatch(UserFlyerFilter.WANT)).toBe(false);
  });

  it('ignores malformed links rather than fetching an unrelated collection', () => {
    for (const [uzytkownik, status] of [
      ['bad', 'trade'],
      [user, 'invalid'],
    ]) {
      expect(readExchangePage(new URLSearchParams({ uzytkownik, status, p: '20' }))).toEqual({
        selection: null,
        first: 0,
      });
    }
  });
});
