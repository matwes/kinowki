import type { CatalogRecord, CatalogRevision } from './catalog.dto';
import type { FilmSummaryDto } from './film.dto';
import type { ImageDto } from './image.dto';
import type { ReleaseLinkDto, FlyerReleaseDto } from './release.dto';
import type { TagDto } from './tag.dto';
import type { FlyerStatusesDto } from './user-flyer.dto';

export const maxFlyerReleases = 100;

export enum FlyerOrientation {
  PORTRAIT = 0,
  LANDSCAPE = 1,
  SQUARE = 2,
}

export interface FlyerMetadata {
  sortName: string;
  sortDate: string;
  filterName: string;
}

export interface CreateFlyerDto {
  kind: number;
  kindNote?: string | null;
  type?: number | null;
  size?: number | null;
  orientation?: FlyerOrientation | null;
  tags: string[];
  note?: string | null;
  releases: string[];
  images: ImageDto[];
  highlight?: boolean;
}

export type UpdateFlyerDto = Partial<CreateFlyerDto> & CatalogRevision;

export interface StoredFlyerDto extends CreateFlyerDto, FlyerMetadata, CatalogRecord {
  createdAt?: string;
}

export interface SmallFlyerDto extends Pick<StoredFlyerDto, '_id' | 'images' | 'orientation'>, FlyerStatusesDto {}

export interface MediumFlyerDto extends SmallFlyerDto {
  film: Pick<FilmSummaryDto, '_id' | 'title'> | null;
  sortDate: string;
}

export interface ExchangeFlyerDto extends SmallFlyerDto {
  releases: ReleaseLinkDto[];
  sortDate: string;
}

export interface FlyerPassportDto extends Pick<
  StoredFlyerDto,
  '_id' | 'kind' | 'kindNote' | 'note' | 'type' | 'size' | 'orientation'
> {
  releases: FlyerReleaseDto[];
  tags: Pick<TagDto, '_id' | 'name'>[];
}

export interface FlyerDto
  extends FlyerPassportDto, Pick<StoredFlyerDto, 'images' | 'revision' | 'highlight' | 'filterName'> {}

export type LargeFlyerDto = FlyerDto & FlyerStatusesDto;

export interface FlyerHighlightDto extends Pick<StoredFlyerDto, '_id' | 'images'> {
  releases: ReleaseLinkDto[];
}
