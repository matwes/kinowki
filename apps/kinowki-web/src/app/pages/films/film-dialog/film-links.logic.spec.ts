import { filmId, filmSearchLinks } from './film-links';

describe('Film identifiers', () => {
  it('accepts a pasted Filmweb URL, including encoded punctuation, or the ID alone', () => {
    for (const text of [
      ' 10061886 ',
      'https://www.filmweb.pl/film/Egzamin+%E2%80%9984-2026-10061886?ref=test#info',
      'https://www.filmweb.pl/entityLink/film/10061886/',
      'https://filmweb.pl/Film?id=10061886',
    ])
      expect(filmId('filmweb', text)).toBe(10061886);
  });

  it('accepts IMDb IDs and title links', () => {
    for (const text of ['86879', 'tt0086879', 'https://m.imdb.com/title/tt0086879/?ref_=abc']) {
      expect(filmId('imdb', text)).toBe(86879);
    }
  });

  it('rejects invalid numbers, wrong domains and links to other entities', () => {
    for (const text of [
      '',
      '0',
      '-1',
      '1e6',
      '123.5',
      '9007199254740992',
      'https://www.filmweb.pl.evil.test/film/Tytul-2026-123',
      'https://www.filmweb.pl/person/Test-123',
      'https://www.imdb.com/name/nm00123/',
    ]) {
      expect(filmId('imdb', text)).toBeNull();
      expect(filmId('filmweb', text)).toBeNull();
    }
    expect(filmId('filmweb', 'tt123')).toBeNull();
    expect(filmId('imdb', 'https://www.filmweb.pl/film/Tytul-2026-123')).toBeNull();
  });

  it('encodes the title and falls back to the available one', () => {
    expect(filmSearchLinks(' A & B ', '', null)).toEqual({
      imdb: 'https://www.imdb.com/find/?s=tt&q=A%20%26%20B',
      filmweb: 'https://www.filmweb.pl/films/search?q=A%20%26%20B',
    });
  });
});
