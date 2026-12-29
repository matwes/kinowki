import { UserFlyerFilter, type CollectorDto, type UserOfferDto } from '@kinowki/shared';

import { exchangeRows, readExchangeSort, searchCollectors } from './exchange-rows';

describe('Exchange rows', () => {
  const users: CollectorDto[] = ['Zero', 'Small', 'Large', 'Both', 'Better', 'Me', 'Equal'].map((name) => ({
    _id: name,
    name,
    email: name + '@example.test',
    recentlyActive: true,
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
    expect(row?.tabs.map(({ state, count }) => [state, count])).toEqual([
      [UserFlyerFilter.TRADE_MATCH, 3],
      [UserFlyerFilter.WANT_MATCH, 4],
      [UserFlyerFilter.HAVE, 20],
      [UserFlyerFilter.TRADE, 10],
      [UserFlyerFilter.WANT, 4],
    ]);
    const rows = exchangeRows(users, current);
    expect(rows.find((u) => u.isCurrent)?.tabs).toHaveLength(3);
    expect(rows.find((u) => u.name === 'Better')?.defaultState).toBe(UserFlyerFilter.TRADE_MATCH);
    expect(rows.find((u) => u.name === 'Large')?.defaultState).toBe(UserFlyerFilter.WANT_MATCH);
    expect(rows.find((u) => u.name === 'Zero')?.defaultState).toBe(UserFlyerFilter.TRADE);
  });

  it('keeps guest collections alphabetical and hides personal match buttons', () => {
    const rows = exchangeRows(users, null);
    expect(rows.map((row) => row.name)).toEqual(['Better', 'Both', 'Equal', 'Large', 'Me', 'Small', 'Zero']);
    expect(rows.every((row) => !row.isCurrent && row.tabs.length === 3 && row.columns.length === 3)).toBe(true);
    expect(readExchangeSort('outgoing', false)).toBe('name');
    expect(readExchangeSort('invalid', true)).toBe('score');
  });

  it('sorts each metric descending, keeping the current user first and breaking ties by relevance', () => {
    const data = users.map((u) => ({ ...u, haveTotal: u.name === 'Zero' ? 1234 : 20 }));
    expect(
      exchangeRows(data, current, 'have')
        .slice(0, 3)
        .map((u) => u.name)
    ).toEqual(['Me', 'Zero', 'Better']);
    expect(
      exchangeRows(data, current, 'incoming')
        .slice(0, 4)
        .map((u) => u.name)
    ).toEqual(['Me', 'Better', 'Both', 'Equal']);
    expect(
      exchangeRows(data, current, 'outgoing')
        .slice(0, 4)
        .map((u) => u.name)
    ).toEqual(['Me', 'Both', 'Large', 'Better']);
    expect(
      exchangeRows(data, current, 'name')
        .slice(0, 3)
        .map((u) => u.name)
    ).toEqual(['Me', 'Better', 'Both']);
  });

  it('matches Polish names and cities with or without diacritics', () => {
    const rows = exchangeRows([{ ...users[0], name: 'Łukasz', city: 'Gdańsk' }, users[1]], current);
    expect(searchCollectors(rows, ' lukasz ').map((u) => u.city)).toEqual(['Gdańsk']);
    expect(searchCollectors(rows, 'GDANSK').map((u) => u.name)).toEqual(['Łukasz']);
    expect(searchCollectors(rows, ' ')).toBe(rows);
  });
});
