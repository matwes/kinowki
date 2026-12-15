import type { Types } from 'mongoose';

import type { DistributorSummaryDto, FilmSummaryDto, PageDto, ReleaseOptionDto, TagDto } from '@kinowki/shared';

import type { CatalogFlyer } from '../flyer/catalog-fields';
import type { Flyer } from '../flyer/flyer.schema';
import type { Release } from '../release/release.schema';
import type { UserFlyer } from '../user-flyer/user-flyer.schema';

// Aggregation returns plain BSON values, including IDs in populated references.
type MongoDoc<T> = Omit<T, '_id'> & { _id: Types.ObjectId };
type DistributorRow = MongoDoc<DistributorSummaryDto>;
type TagRow = MongoDoc<Pick<TagDto, '_id' | 'name'>>;

export type ReleaseRow = MongoDoc<Release> & { distributorDocs: DistributorRow[] };
export type ReleaseOptionRow = MongoDoc<ReleaseOptionDto>;
export type ReleaseDetailsRow = Omit<MongoDoc<Release>, 'film' | 'distributors'> & {
  film: MongoDoc<FilmSummaryDto> | null;
  distributors: DistributorRow[];
};
export type ReleaseLinkRow = Pick<MongoDoc<Release>, '_id' | 'date'> & {
  film: MongoDoc<Pick<FilmSummaryDto, 'title'>> | null;
};

export type UserFlyerRow = MongoDoc<UserFlyer>;
export interface PublicStatusesRow {
  have: Types.ObjectId[];
  trade: Types.ObjectId[];
  want: Types.ObjectId[];
}
export interface StatusesRow extends PublicStatusesRow {
  userFlyer?: UserFlyerRow;
}

export type StoredFlyerRow = MongoDoc<Flyer>;
export type DisplayFieldsRow = Omit<MongoDoc<CatalogFlyer>, 'tags' | 'releases'>;
export type FlyerRow = MongoDoc<CatalogFlyer> & StatusesRow & { tagDocs: TagRow[] };
export type HighlightRow = Pick<StoredFlyerRow, '_id' | 'images'> & { releases: ReleaseLinkRow[] };
export type FlyerDetailsRow = Omit<StoredFlyerRow, 'tags' | 'releases'> &
  StatusesRow & {
    tags: TagRow[];
    releases: ReleaseDetailsRow[];
  };
type CollectionFlyerRow = DisplayFieldsRow & Pick<StoredFlyerRow, 'releases' | 'filterName' | 'tags'>;
export interface CollectionPageRow extends PageDto<CollectionFlyerRow> {
  releases: Pick<MongoDoc<Release>, '_id' | 'date' | 'film'>[];
  films: NonNullable<ReleaseLinkRow['film']>[];
  tags: TagRow[];
  statuses: MongoDoc<StatusesRow>[];
}
export interface ExchangeFlyerRow extends DisplayFieldsRow, StatusesRow {
  tags: TagRow[];
  releases: ReleaseLinkRow[];
}
