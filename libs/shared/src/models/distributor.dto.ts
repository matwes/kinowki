import type { CatalogRecord, CatalogRevision } from './catalog.dto';

export interface CreateDistributorDto {
  name: string;
}

export type UpdateDistributorDto = CreateDistributorDto & CatalogRevision;

export interface DistributorStatsDto {
  releasesCount: number;
  pastReleasesCount: number;
  pastReleasesWithFlyersCount: number;
  pastReleasesWithFlyersPercent: number;
  flyerProbability: number;
  firstYear: number | null;
  lastYear: number | null;
}

export interface DistributorDto extends CreateDistributorDto, DistributorStatsDto, CatalogRecord {}

export type DistributorSummaryDto = Pick<DistributorDto, '_id' | 'name'> & { flyerProbability?: number };
