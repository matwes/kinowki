import { filmPayload, parseReleaseDate } from './film-payload';

const film = { title: '  Łowca  ', originalTitle: '  Hunter  ', genres: [3, 1], year: 2026 };
const release = { distributors: ['company'], releaseType: 1 };

describe('Film editor payload', () => {
  it('keeps existing IDs and partial dates, sorts by local date and omits editor fields', () => {
    const input = {
      ...film,
      releases: [
        { ...release, _id: 'existing', ...parseReleaseDate('2026-03-00') },
        { ...release, date: new Date(2026, 0, 1), noDay: false },
      ],
    };
    const result = filmPayload(input);
    expect(result).toStrictEqual({
      title: 'Łowca',
      originalTitle: 'Hunter',
      firstLetter: 'Ł',
      year: 2026,
      genres: [1, 3],
      releases: [
        { ...release, date: '2026-01-01' },
        { ...release, _id: 'existing', date: '2026-03-00' },
      ],
    });
    expect(input.releases[0]).toMatchObject({ _id: 'existing' });
    expect(input.genres).toEqual([3, 1]);
  });

  it('distinguishes clearing a release note from leaving it unset after reordering', () => {
    const data = { ...release, ...parseReleaseDate('2026-03-00'), note: '' };
    const result = filmPayload(
      {
        ...film,
        releases: [
          { ...data, _id: 'empty' },
          { ...data, _id: 'clear' },
        ],
      },
      [{ _id: 'clear', note: 'before' }, { _id: 'empty' }]
    );
    expect(result?.releases?.[0]).not.toHaveProperty('note');
    expect(result?.releases?.[1]).toHaveProperty('note', '');
  });

  it('supports a film without releases and the fallback alphabet groups', () => {
    expect(filmPayload({ ...film, title: 'Été', releases: [] })).toMatchObject({ firstLetter: 'E', releases: [] });
    expect(filmPayload({ ...film, title: '12', releases: [] })?.firstLetter).toBe('#');
  });

  it('never sends an incomplete release or whitespace title', () => {
    expect(filmPayload({ ...film, releases: [{ ...release, date: null, noDay: false }] })).toBeNull();
    expect(filmPayload({ ...film, title: '  ', releases: [] })).toBeNull();
  });
});
