import type { Types } from 'mongoose';

import type { CatalogFilmDto, FilmDto } from '@kinowki/shared';
import type { Film } from './film.schema';

export type CatalogFilmRow = Omit<Film, 'description'> & { _id: Types.ObjectId };

export function toCatalogFilm(row: CatalogFilmRow): CatalogFilmDto {
  return {
    _id: row._id.toString(),
    revision: row.revision ?? 0,
    title: row.title,
    originalTitle: row.originalTitle,
    firstLetter: row.firstLetter,
    year: row.year,
    genres: row.genres,
    imdb: row.imdb,
    group: row.group == null ? row.group : row.group.toString(),
  };
}

export function toFilmDto(row: Film & { _id: Types.ObjectId }): FilmDto {
  return { ...toCatalogFilm(row), description: row.description };
}
