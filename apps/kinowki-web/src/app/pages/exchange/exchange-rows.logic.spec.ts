import { UserFlyerFilter, type UserDto, type UserOfferDto } from '@kinowki/shared';

import { exchangeRows } from './exchange-rows';

describe('Exchange rows', () => {
  const users: UserDto[] = ['Zero', 'Small', 'Large', 'Both', 'Better', 'Me', 'Equal'].map((name) => ({
    _id: name,
    name,
    email: name + '@example.test',
    role: 'user',
    isActive: true,
    haveTotal: 20,
    tradeTotal: 10,
    wantTotal: 4,
  }));
  const current: UserOfferDto = {
    activeUser: 'Me',
    offers: { trade: { Both: 10, Better: 4, Large: 10, Equal: 2 }, want: { Both: 2, Better: 3, Small: 1, Equal: 2 } },
  };

  it('puts me first, then reciprocal matches by minimum, one-way matches by maximum and ties by name', () => {
    expect(exchangeRows(users, current).map((row) => row.name)).toEqual([
      'Me',
      'Better',
      'Both',
      'Equal',
      'Large',
      'Small',
      'Zero',
    ]);
  });

  it('maps my incoming offers to their trade filter and outgoing offers to their wanted filter', () => {
    const row = exchangeRows(users, current).find((user) => user.name === 'Better');
    expect(row?.trade).toEqual([
      { label: '10', value: { user: 'Better', state: UserFlyerFilter.TRADE } },
      { label: '3', value: { user: 'Better', state: UserFlyerFilter.TRADE_MATCH } },
    ]);
    expect(row?.want).toEqual([
      { label: '4', value: { user: 'Better', state: UserFlyerFilter.WANT } },
      { label: '4', value: { user: 'Better', state: UserFlyerFilter.WANT_MATCH } },
    ]);
  });

  it('keeps guest collections alphabetical and hides personal match buttons', () => {
    const rows = exchangeRows(users, null);
    expect(rows.map((row) => row.name)).toEqual(['Better', 'Both', 'Equal', 'Large', 'Me', 'Small', 'Zero']);
    expect(
      rows.every(
        (row) => !row.isCurrent && row.trade.length === 1 && row.want.length === 1 && row.collection.length === 1
      )
    ).toBe(true);
  });
});
