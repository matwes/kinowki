import type { ImageDto } from './image.dto';
import type { ReleaseLinkDto, ReleaseDto } from './release.dto';
import type { TagDto } from './tag.dto';
import type { FlyerStatusesDto } from './user-flyer.dto';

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
  kindNote?: string;
  type?: number;
  size?: number;
  orientation?: FlyerOrientation;
  tags: string[];
  note?: string;
  releases: string[];
  images: ImageDto[];
  highlight?: boolean;
}

export type UpdateFlyerDto = Partial<Omit<CreateFlyerDto, 'size'>> & { size?: number | null };

export interface StoredFlyerDto extends CreateFlyerDto, FlyerMetadata {
  _id: string;
  createdAt: string;
}

export interface FlyerDto<TRelease = ReleaseDto> extends Omit<StoredFlyerDto, 'releases' | 'tags'> {
  releases: TRelease[];
  tags: TagDto[];
}

export type FlyerWithStatusesDto<TRelease = ReleaseDto> = FlyerDto<TRelease> & FlyerStatusesDto;

export type CatalogFlyerDto = Omit<FlyerWithStatusesDto<string>, 'filterName' | 'highlight' | 'createdAt'>;
export type FlyerDisplayDto = Omit<CatalogFlyerDto, 'releases'>;
export interface ExchangeFlyerDto extends FlyerDisplayDto {
  releases: ReleaseLinkDto[];
}

export interface FlyerHighlightDto extends Pick<StoredFlyerDto, '_id' | 'images'> {
  releases: ReleaseLinkDto[];
}
