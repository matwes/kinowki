import type { CatalogRecord, CatalogRevision } from './catalog.dto';
import type { ImageDto } from './image.dto';
import type { ReleaseLinkDto, ReleaseDto } from './release.dto';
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

export interface FlyerDto<TRelease = ReleaseDto> extends Omit<StoredFlyerDto, 'releases' | 'tags'> {
  releases: TRelease[];
  tags: Pick<TagDto, '_id' | 'name'>[];
}

export type FlyerWithStatusesDto<TRelease = ReleaseDto> = FlyerDto<TRelease> & FlyerStatusesDto;

export type CatalogFlyerDto = Omit<FlyerWithStatusesDto<string>, 'filterName' | 'highlight' | 'createdAt' | 'revision'>;
export type FlyerDisplayDto = Omit<CatalogFlyerDto, 'releases'>;
export interface ExchangeFlyerDto extends FlyerDisplayDto {
  releases: ReleaseLinkDto[];
}

export interface FlyerHighlightDto extends Pick<StoredFlyerDto, '_id' | 'images'> {
  releases: ReleaseLinkDto[];
}
