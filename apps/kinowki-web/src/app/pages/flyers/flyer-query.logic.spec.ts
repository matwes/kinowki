import { readFlyerQuery, writeFlyerQuery } from './flyer-query';

describe('Flyer filters', () => {
  it('restores all selections without waiting for the dictionaries', () => {
    const tag = 'b'.repeat(24);
    const size = 'a'.repeat(24);
    const filters = readFlyerQuery(
      new URLSearchParams(`p=10&sort=3&typ=5&obieg=3&rozmiar=${size.toUpperCase()}&nazwa=Film&tag=${tag}`)
    );
    expect(filters).toEqual({
      first: 10,
      rows: 10,
      sort: 3,
      flyerType: 5,
      flyerKind: 3,
      flyerSize: size,
      filterName: 'Film',
      flyerTags: tag,
    });
    expect(writeFlyerQuery(filters)).toEqual({ p: 10, sort: 3, typ: 5, obieg: 3, rozmiar: size, nazwa: 'Film', tag });
  });

  it.each(['a6', 'smaller', 'larger', 'unknown', '5'.repeat(24)])('keeps dynamic size %s in the URL', (size) => {
    const query = readFlyerQuery(new URLSearchParams('rozmiar=' + size));
    expect(query.flyerSize).toBe(size);
    expect(writeFlyerQuery(query).rozmiar).toBe(size);
  });

  it.each(['500', '501', '559', 'not-an-id', 'z'.repeat(24)])('ignores obsolete or invalid size %s', (size) => {
    const query = readFlyerQuery(new URLSearchParams('rozmiar=' + size));
    expect(query.flyerSize).toBeUndefined();
    expect(writeFlyerQuery(query).rozmiar).toBeUndefined();
  });

  it('drops invalid filters and falls back to default sorting', () => {
    expect(readFlyerQuery(new URLSearchParams('sort=-1&typ=5555&rozmiar=-50&tag=oops'))).toEqual({
      first: 0,
      rows: 10,
      sort: 1,
    });
  });
});
