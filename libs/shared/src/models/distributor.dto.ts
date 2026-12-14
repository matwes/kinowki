export interface CreateDistributorDto {
  name: string;
}

export type UpdateDistributorDto = CreateDistributorDto;

export interface DistributorStatsDto {
  releasesCount: number;
  pastReleasesCount: number;
  pastReleasesWithFlyersCount: number;
  pastReleasesWithFlyersPercent: number;
  flyerProbability: number;
  firstYear: number | null;
  lastYear: number | null;
}

export interface DistributorDto extends CreateDistributorDto, DistributorStatsDto {
  _id: string;
}

export type DistributorSummaryDto = Pick<DistributorDto, '_id' | 'name'> & { flyerProbability?: number };
