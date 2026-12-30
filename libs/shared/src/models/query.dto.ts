import type { FlyerSizeFilter } from './flyer-size.dto';
import type { PageParams } from './page.dto';
import type { UserFlyerFilter } from './user-flyer.dto';

export interface NamedQueryDto extends PageParams {
  name?: string;
}

export interface ActivityQueryDto extends NamedQueryDto {
  activity?: 'active' | 'archive';
}

export type DistributorQueryDto = ActivityQueryDto;

export interface FilmQueryDto extends PageParams {
  title?: string;
  letter?: string;
  genres?: number[];
  withFlyers?: '1';
}

export interface ReleaseQueryDto extends PageParams {
  omitStats?: '1';
  withFlyers?: '1';
  film?: string;
  distributor?: string;
  year?: number;
  month?: number;
}

export interface FlyerQueryDto extends PageParams {
  filterName?: string;
  flyerKind?: number;
  flyerSize?: FlyerSizeFilter;
  flyerType?: number;
  flyerTags?: string;
  sort?: number;
}

export interface UserFlyerQueryDto extends PageParams {
  user: string;
  state: UserFlyerFilter;
}

export interface ReleaseOptionsQueryDto extends PageParams {
  film: string;
}
