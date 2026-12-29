import type { PipelineStage, Types } from 'mongoose';

import type { CatalogFilmDto, FilmDto, FilmSummaryDto } from '@kinowki/shared';
import type { Film } from './film.schema';

export const filmSummaryFields = {
  _id: 1,
  title: 1,
  originalTitle: 1,
  year: 1,
  imdb: 1,
  filmweb: 1,
  genres: 1,
} as const satisfies Record<keyof FilmSummaryDto, 1>;

// Keep releases whose film no longer exists, with an explicit null in the API.
export const filmSummaryLookup = [
  {
    $lookup: {
      from: 'films',
      localField: 'film',
      foreignField: '_id',
      as: 'film',
      pipeline: [{ $project: filmSummaryFields }],
    },
  },
  { $set: { film: { $ifNull: [{ $first: '$film' }, null] } } },
] satisfies PipelineStage.FacetPipelineStage[];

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
    filmweb: row.filmweb,
    group: row.group == null ? row.group : row.group.toString(),
  };
}

export type ListedFilm = CatalogFilmDto & Pick<Film, 'flyerCount'>;

export function toListedFilm(row: CatalogFilmRow): ListedFilm {
  return { ...toCatalogFilm(row), flyerCount: row.flyerCount };
}

export function toFilmDto(row: Film & { _id: Types.ObjectId }): FilmDto {
  return { ...toCatalogFilm(row), description: row.description };
}
