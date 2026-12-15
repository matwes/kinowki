import type { Flyer } from './flyer.schema';

export type CatalogFlyer = Omit<Flyer, 'filterName' | 'highlight' | 'createdAt' | 'revision'>;

export const displayProjection = {
  _id: 1,
  sortDate: 1,
  sortName: 1,
  images: 1,
  kind: 1,
  kindNote: 1,
  note: 1,
  orientation: 1,
  size: 1,
  type: 1,
} as const;

export const catalogFields = {
  ...displayProjection,
  releases: 1,
  tags: 1,
} as const satisfies Record<keyof CatalogFlyer | '_id', 1>;
