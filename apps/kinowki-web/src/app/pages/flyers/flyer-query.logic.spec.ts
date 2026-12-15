import { readFlyerQuery, writeFlyerQuery } from './flyer-query';

describe('Flyer filters', () => {
  it('restores all selections without waiting for the tag list', () => {
    const tag = 'b'.repeat(24);
    const filters = readFlyerQuery(new URLSearchParams('p=10&sort=3&typ=5&obieg=3&rozmiar=501&nazwa=Film&tag=' + tag));
    expect(filters).toEqual({
      first: 10,
      rows: 10,
      sort: 3,
      flyerType: 5,
      flyerKind: 3,
      flyerSize: 501,
      filterName: 'Film',
      flyerTags: tag,
    });
    expect(writeFlyerQuery(filters)).toEqual({ p: 10, sort: 3, typ: 5, obieg: 3, rozmiar: 501, nazwa: 'Film', tag });
  });

  it('drops invalid filters and falls back to default sorting', () => {
    expect(readFlyerQuery(new URLSearchParams('sort=-1&typ=5555&rozmiar=10000&tag=oops'))).toEqual({
      first: 0,
      rows: 10,
      sort: 1,
    });
  });
});
