import { readFilmQuery, writeFilmQuery } from './film-query';

describe('Film filters', () => {
  it('restores a link including Polish letters, a title, multiple genres and paging', () => {
    const params = new URLSearchParams('p=40&ulotki=1&tytul=Łowca&l=Ł&gatunek=1,5,1,wrong,999');
    const page = readFilmQuery(params);
    expect(page).toEqual({ first: 40, rows: 20, withFlyers: '1', title: 'Łowca', letter: 'Ł', genres: [1, 5] });
    expect(writeFilmQuery(page)).toEqual({ p: 40, ulotki: '1', tytul: 'Łowca', l: 'Ł', gatunek: '1,5' });
  });

  it('omits empty and unrecognized filters', () => {
    const page = readFilmQuery(new URLSearchParams('ulotki=0&gatunek=&l=99&tytul='));
    expect(page).toEqual({ first: 0, rows: 20 });
    expect(writeFilmQuery({ ...page, genres: [] })).toEqual({ p: 0, ulotki: '0' });
  });
});
