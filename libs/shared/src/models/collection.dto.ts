import type { FilmSummaryDto } from './film.dto';
import type { FlyerDisplayDto } from './flyer.dto';

export const collectionPageSize = 500;

export interface CollectionQueryDto {
  year: number;
  first: number;
}

export interface CollectionFlyerDto extends FlyerDisplayDto {
  film: Pick<FilmSummaryDto, '_id' | 'title'> | null;
  filterName: string;
}
