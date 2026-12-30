import type { CatalogRecord, CatalogRevision } from './catalog.dto';
import type { DistributorLinkDto, DistributorSummaryDto } from './distributor.dto';
import type { FilmSummaryDto } from './film.dto';
import type { SmallFlyerDto } from './flyer.dto';

export interface CreateReleaseDto {
  film: string;
  date: string;
  distributors: string[];
  releaseType: number;
  note?: string | null;
}

export type UpdateReleaseDto = Partial<CreateReleaseDto> & CatalogRevision;

export interface StoredReleaseDto extends CreateReleaseDto, CatalogRecord {}

export interface ReleaseDto<TFilm = FilmSummaryDto | null> extends Omit<StoredReleaseDto, 'film' | 'distributors'> {
  film: TFilm;
  distributors: DistributorSummaryDto[];
}

export interface ReleaseWithFlyersDto<
  TFilm = FilmSummaryDto | null,
  TFlyer extends SmallFlyerDto = SmallFlyerDto,
> extends ReleaseDto<TFilm> {
  flyers: TFlyer[];
}

export interface ReleaseOptionDto extends Pick<StoredReleaseDto, '_id' | 'date' | 'releaseType' | 'note'> {
  film: Pick<FilmSummaryDto, 'title' | 'originalTitle'>;
}

export type FilmReleaseDto<TFlyer extends SmallFlyerDto = SmallFlyerDto> = ReleaseWithFlyersDto<string, TFlyer>;
export interface ReleaseLinkDto extends Pick<StoredReleaseDto, '_id' | 'date'> {
  film: Pick<FilmSummaryDto, '_id' | 'title'> | null;
}

export interface FlyerReleaseDto extends Pick<StoredReleaseDto, '_id' | 'date' | 'releaseType' | 'note'> {
  film: FilmSummaryDto | null;
  distributors: DistributorLinkDto[];
  /** Included on the large flyer list, independent of the current page and filters. */
  flyerCount?: number;
}

export interface DistributorReleaseStatsDto {
  distributor?: DistributorLinkDto;
  years: { year: number; releases: number; withFlyers: number; flyers: number }[];
}
