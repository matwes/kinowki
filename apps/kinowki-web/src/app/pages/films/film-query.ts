import { genreMap, type FilmQueryDto } from '@kinowki/shared';
import { offset, searchText, type QueryParams } from '../../shared/list/list-query';
import { letters } from './letters';

export const filmLetters = ['#', ...letters];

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
    title: searchText(params.get('tytul')),
    letter: letter && filmLetters.includes(letter) ? letter : undefined,
    genres: genres?.length ? [...new Set(genres)] : undefined,
  };
}

export function writeFilmQuery({ first, title, letter, genres }: FilmQueryDto) {
  return { p: first, tytul: title || undefined, l: letter, gatunek: genres?.join(',') || undefined };
}
