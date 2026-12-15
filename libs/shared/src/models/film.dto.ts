import type { CreateReleaseDto, FilmReleaseDto } from './release.dto';

export interface CreateFilmDto {
  title: string;
  originalTitle?: string;
  firstLetter: string;
  year: number;
  genres: number[];
  description?: string;
  imdb?: number;
  group?: string;
}

export type FilmReleaseInput = Omit<CreateReleaseDto, 'film'> & { _id?: string };

export interface SaveFilmDto extends CreateFilmDto {
  releases?: FilmReleaseInput[];
}

export interface UpdateFilmDto extends Partial<Omit<SaveFilmDto, 'imdb'>> {
  imdb?: number | null;
  deletedReleaseIds?: string[];
}

export interface FilmDto extends CreateFilmDto {
  _id: string;
}

export type CatalogFilmDto = Omit<FilmDto, 'description'>;
export type FilmSummaryDto = Pick<FilmDto, '_id' | 'title' | 'originalTitle' | 'year' | 'imdb'>;

export interface FilmWithReleasesDto extends CatalogFilmDto {
  releases: FilmReleaseDto[];
  flyerCount: number;
}

export interface FilmGroupDetailsDto {
  group: { id: string; name: string; virtual: boolean };
  films: FilmWithReleasesDto[];
}
