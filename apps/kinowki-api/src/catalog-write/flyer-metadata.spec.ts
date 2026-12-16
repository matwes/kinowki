import { generateFlyerMetadata } from './flyer-metadata';

describe('Flyer metadata', () => {
  const labels = new Map([
    ['base', ''],
    ['larger', 'A5'],
  ]);
  const a = {
    _id: 'a',
    date: '2026-02-00',
    releaseType: 2,
    note: 'Kraków',
    film: { title: 'Alfa', originalTitle: 'Alpha' },
  };
  const b = { _id: 'b', date: '2026-02-01', releaseType: 3, note: 'DVD', film: { title: 'Beta' } };

  it('uses the earliest release for labels and all releases for search', () => {
    expect(
      generateFlyerMetadata({ kindNote: 'kino', note: 'opis', size: 'larger', type: 2, orientation: 1 }, [b, a], labels)
    ).toEqual({
      releases: ['a', 'b'],
      sortDate: a.date,
      sortName: 'Alfa | Beta [festiwalowa] [Kraków] [A5] [pozioma] [sztywna] [kino] [opis]',
      filterName: 'Alfa;Alpha;Kraków;Beta;DVD;kino;opis',
    });
  });
  it('breaks date ties by title, preserving the original order for identical titles', () => {
    expect(generateFlyerMetadata({}, [{ ...b, date: a.date }, a, { ...a, _id: 'c' }], labels).releases).toEqual([
      'a',
      'c',
      'b',
    ]);
  });
  it.each([1, 5])('omits default labels for release type %i', (releaseType) => {
    expect(
      generateFlyerMetadata({ size: 'base', type: 14, orientation: 0 }, [{ ...a, releaseType, note: '' }], labels)
    ).toMatchObject({
      sortName: 'Alfa',
      filterName: 'Alfa;Alpha',
    });
  });
});
