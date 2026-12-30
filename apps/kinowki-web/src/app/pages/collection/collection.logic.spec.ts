import { type CollectionFlyerDto, UserFlyerStatus } from '@kinowki/shared';
import {
  type CollectionQuery,
  collectionStats,
  filterCollection,
  readCollection,
  sortCollection,
  writeCollection,
} from './collection';

function flyer(title: string, date: string, status?: UserFlyerStatus): CollectionFlyerDto {
  return {
    _id: title,
    sortDate: date,
    film: { _id: title, title },
    filmCount: 2,
    sortName: title,
    filterName: title + ';Drugi tytuł',
    images: [],
    have: status === UserFlyerStatus.HAVE ? ['me'] : [],
    trade: status === UserFlyerStatus.TRADE ? ['me'] : [],
    want: status === UserFlyerStatus.WANT ? ['me'] : [],
    userFlyer: status === undefined ? undefined : { _id: title, user: 'me', status },
  };
}

const items = [
  flyer('Mewa', '2025-03-01', UserFlyerStatus.HAVE),
  flyer('Łódź', '2025-03-01', UserFlyerStatus.TRADE),
  { ...flyer('Zegar', '2025-01-00', UserFlyerStatus.WANT), trade: ['a', 'b'] },
  flyer('Aktor', '2025-01-09', UserFlyerStatus.UNWANTED),
  flyer('Las', '2025-04-04'),
];
const query = readCollection(new URLSearchParams('r=2025'));

function titles(patch: Partial<CollectionQuery>) {
  const filters = { ...query, ...patch };
  return filterCollection(sortCollection(items, filters.sort), filters).map((row) => row._id);
}

describe('Annual collection', () => {
  it('counts trade once towards completion and separates unwanted and unmarked flyers', () => {
    expect(collectionStats(items)).toEqual({
      all: 5,
      have: 2,
      haveOnly: 1,
      trade: 1,
      want: 1,
      unwanted: 1,
      unmarked: 1,
      available: 1,
      percent: 40,
    });
    expect(collectionStats([]).percent).toBe(0);
    expect(collectionStats(Array(349).fill(items[0]).concat(items[4])).percent).toBe(99);
    expect(collectionStats(items.slice(0, 2)).percent).toBe(100);
    expect(titles({ status: 'have' })).toEqual(['Łódź', 'Mewa']);
    expect(titles({ status: 'trade' })).toEqual(['Łódź']);
    expect(titles({ status: 'available' })).toEqual(['Zegar']);
    expect(collectionStats([{ ...items[2], trade: ['me'] }]).available).toBe(0);
  });

  it('excludes trade-only offers from ownership, completion and popularity, keeping them available', () => {
    const tradeOnly = {
      ...items[1],
      tradeOnlyCount: 1,
      userFlyer: { _id: 'offer', user: 'me', status: UserFlyerStatus.TRADE, inCollection: false },
    };
    const list = [tradeOnly, items[0]];
    expect(collectionStats(list)).toMatchObject({ have: 1, haveOnly: 1, trade: 1, unmarked: 0, percent: 50 });
    expect(filterCollection(list, { ...query, status: 'have' })).toEqual([items[0]]);
    expect(filterCollection(list, { ...query, status: 'trade' })).toEqual([tradeOnly]);
    expect(sortCollection(list, 'popular')).toEqual([items[0], tradeOnly]);
    expect(collectionStats([{ ...items[2], tradeOnlyCount: 2 }]).available).toBe(1);
  });

  it('uses Polish title order, then stable tie breaks without mutating the data', () => {
    expect(titles({})).toEqual(['Aktor', 'Las', 'Łódź', 'Mewa', 'Zegar']);
    expect(titles({ sort: 'za' })).toEqual([...titles({})].reverse());
    expect(titles({ sort: 'oldest' })).toEqual(['Zegar', 'Aktor', 'Łódź', 'Mewa', 'Las']);
    expect(titles({ sort: 'newest' })).toEqual(['Las', 'Łódź', 'Mewa', 'Aktor', 'Zegar']);
    expect(titles({ sort: 'popular' })[0]).toBe('Zegar');
    expect(titles({ sort: 'rare' })[0]).toBe('Aktor');
    expect(titles({ sort: 'wanted' })[0]).toBe('Zegar');
    expect(items[0]._id).toBe('Mewa');
  });

  it('combines month, status and case-insensitive search across titles', () => {
    expect(titles({ month: 1, title: ' DRUGI ', status: 'want' })).toEqual(['Zegar']);
    expect(titles({ month: 3, title: 'łódź' })).toEqual(['Łódź']);
    expect(titles({ month: 3, title: 'Zegar' })).toEqual([]);
  });

  it('uses a valid saved sort only as a fallback and keeps explicit A–Z in links', () => {
    expect(readCollection(new URLSearchParams('sort=invalid'), 'rare').sort).toBe('rare');
    expect(readCollection(new URLSearchParams(), 'obsolete').sort).toBe('az');
    const alphabetical = readCollection(new URLSearchParams('sort=az'), 'newest');
    expect(writeCollection(alphabetical).sort).toBe('az');
  });

  it('keeps valid URL filters and drops invalid values', () => {
    const params = new URLSearchParams('r=2025&m=12&tytul=Kino&status=available&sort=popular');
    expect(writeCollection(readCollection(params))).toEqual({
      r: 2025,
      m: 12,
      tytul: 'Kino',
      status: 'available',
      sort: 'popular',
    });
    expect(readCollection(new URLSearchParams('r=1989&m=1.5&status=other&sort=no'))).toEqual({
      ...query,
      year: new Date().getFullYear(),
    });
  });
});
