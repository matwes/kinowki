export interface CatalogRevision {
  revision: number;
}

export interface CatalogRecord extends CatalogRevision {
  _id: string;
}
