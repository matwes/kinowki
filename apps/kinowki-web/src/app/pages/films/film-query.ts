import { filmLetters, genreMap, type FilmQueryDto } from '@kinowki/shared';
import { readFlyerFilter } from '../../shared/list/flyer-filter';
import { offset, searchText, type QueryParams } from '../../shared/list/list-query';

export function readFilmQuery(params: QueryParams): FilmQueryDto {
  const letter = params.get('l')?.toUpperCase();
  const genres = params
    .get('gatunek')
    ?.split(',')
    .map(Number)
    .filter((value) => Object.hasOwn(genreMap, value));
  return {
    first: offset(params.get('p')),
    rows: 20,
    withFlyers: readFlyerFilter(params) ? '1' : undefined,
    title: searchText(params.get('tytul')),
    letter: letter && filmLetters.includes(letter) ? letter : undefined,
    genres: genres?.length ? [...new Set(genres)] : undefined,
  };
}

export function writeFilmQuery({ first, title, letter, genres, withFlyers }: FilmQueryDto) {
  return {
    p: first,
    ulotki: withFlyers ?? '0',
    tytul: title || undefined,
    l: letter,
    gatunek: genres?.join(',') || undefined,
  };
}
