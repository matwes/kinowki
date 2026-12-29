import type { CatalogRecord, CatalogRevision } from './catalog.dto';
import type { GalleryFlyerDto, SmallFlyerDto } from './flyer.dto';
import type { CreateReleaseDto, FilmReleaseDto, ReleaseDto } from './release.dto';

export interface CreateFilmDto {
  title: string;
  originalTitle?: string | null;
  year: number;
  genres: number[];
  description?: string | null;
  imdb?: number | null;
  filmweb?: number | null;
  group?: string | null;
}

type NewFilmRelease = Omit<CreateReleaseDto, 'film'>;
export type FilmReleaseInput = NewFilmRelease & { _id?: string };

export interface SaveFilmDto extends CreateFilmDto {
  releases?: NewFilmRelease[];
}

export interface UpdateFilmDto extends Partial<CreateFilmDto>, CatalogRevision {
  releases?: FilmReleaseInput[];
  deletedReleaseIds?: string[];
}

export interface FilmDto extends CreateFilmDto, CatalogRecord {
  firstLetter: string;
}

export type CatalogFilmDto = Omit<FilmDto, 'description'>;
export type FilmSummaryDto = Pick<FilmDto, '_id' | 'title' | 'originalTitle' | 'year' | 'imdb' | 'filmweb' | 'genres'>;

export interface FilmEditDto extends CatalogFilmDto {
  releases: ReleaseDto<string>[];
}

export interface FilmWithReleasesDto<TFlyer extends SmallFlyerDto = SmallFlyerDto> extends FilmEditDto {
  releases: FilmReleaseDto<TFlyer>[];
  flyerCount: number;
}

export interface FilmGroupDetailsDto {
  group: { id: string; name: string; virtual: boolean };
  films: FilmWithReleasesDto<GalleryFlyerDto>[];
}

export interface DeleteFilmDto extends CatalogRevision {
  releaseIds?: string[];
}
