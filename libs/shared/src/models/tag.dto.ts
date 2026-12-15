import type { CatalogRecord, CatalogRevision } from './catalog.dto';

export interface CreateTagDto {
  name: string;
}

export type UpdateTagDto = CreateTagDto & CatalogRevision;

export interface TagDto extends CreateTagDto, CatalogRecord {}
