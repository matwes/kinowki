import type { MediumFlyerDto } from './flyer.dto';

export const collectionPageSize = 500;

export interface CollectionQueryDto {
  year: number;
  first: number;
}

export interface CollectionFlyerDto extends MediumFlyerDto {
  sortName: string;
  filterName: string;
}
