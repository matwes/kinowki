import { UserFlyerFilter, type ExchangeCollectorDto } from '@kinowki/shared';

import { exchangeRow, readExchangeSort } from './exchange-rows';

describe('Exchange rows', () => {
  const user: ExchangeCollectorDto = {
    _id: 'collector',
    name: 'Kasia',
    email: 'kasia@example.test',
    recentlyActive: true,
    haveTotal: 20,
    tradeTotal: 10,
    wantTotal: 4,
    incoming: 3,
    outgoing: 4,
  };

  it('maps incoming and outgoing totals to the selected collector’s trade and wanted filters', () => {
    const row = exchangeRow(user, 'viewer');
    expect(row.tabs.map(({ state, count }) => [state, count])).toEqual([
      [UserFlyerFilter.TRADE_MATCH, 3],
      [UserFlyerFilter.WANT_MATCH, 4],
      [UserFlyerFilter.HAVE, 20],
      [UserFlyerFilter.TRADE, 10],
      [UserFlyerFilter.WANT, 4],
    ]);
    expect(row.other).toHaveLength(0);
    expect(row.defaultState).toBe(UserFlyerFilter.TRADE_MATCH);
    expect(exchangeRow({ ...user, incoming: 0 }, 'viewer').defaultState).toBe(UserFlyerFilter.WANT_MATCH);
    expect(exchangeRow({ ...user, incoming: 0, outgoing: 0 }, 'viewer').defaultState).toBe(UserFlyerFilter.TRADE);
  });

  it('keeps the viewer’s collection first and shows other totals only for signed-in details', () => {
    const detail = { ...user, otherTotals: { unwanted: 10, unmarked: 15 } };
    const own = exchangeRow(detail, user._id);
    expect(own.defaultState).toBe(UserFlyerFilter.HAVE);
    expect(own.columns).toHaveLength(1);
    expect(own.tabs).toHaveLength(3);
    expect(own.other.map(({ state, count }) => [state, count])).toEqual([
      [UserFlyerFilter.UNMARKED, 15],
      [UserFlyerFilter.UNWANTED, 10],
    ]);
    const guest = exchangeRow(detail, null);
    expect(guest.other).toHaveLength(0);
    expect(guest.columns.map(({ state }) => state)).toEqual([
      UserFlyerFilter.HAVE,
      UserFlyerFilter.TRADE,
      UserFlyerFilter.WANT,
    ]);
    expect(readExchangeSort('outgoing', false)).toBe('name');
    expect(readExchangeSort('invalid', true)).toBe('score');
  });
});
