import type { CatalogRecord, CatalogRevision } from './catalog.dto';

export interface CreateFilmGroupDto {
  name: string;
}

export type UpdateFilmGroupDto = CreateFilmGroupDto & CatalogRevision;

export interface FilmGroupDto extends CreateFilmGroupDto, CatalogRecord {}
