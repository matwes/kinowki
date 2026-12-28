import type { CatalogRecord, CatalogRevision } from './catalog.dto';

export const distributorLogoPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:png|ico|webp|jpe?g)$/;
export const distributorLogoMaxLength = 128;

export interface CreateDistributorDto {
  name: string;
  logo?: string | null;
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

export interface DistributorDto extends CreateDistributorDto, DistributorStatsDto, CatalogRecord {
  isArchived: boolean;
}

export const recentReleaseLimit = 10;

export type DistributorLinkDto = Pick<DistributorDto, '_id' | 'name' | 'logo'>;

export type DistributorSummaryDto = DistributorLinkDto &
  Partial<Pick<DistributorStatsDto, 'flyerProbability' | 'pastReleasesCount'>>;

export interface DistributorActivityCounts {
  active: number;
  archive: number;
  all: number;
}
