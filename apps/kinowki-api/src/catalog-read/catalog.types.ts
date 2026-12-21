import type { Types } from 'mongoose';

import type {
  DistributorLinkDto,
  DistributorSummaryDto,
  FilmSummaryDto,
  PageDto,
  ReleaseOptionDto,
  TagDto,
  ViewerFlyerStatusDto,
} from '@kinowki/shared';

import type {
  catalogFields,
  collectionFields,
  exchangeFields,
  largeFields,
  passportFields,
  scanFields,
} from '../flyer/catalog-fields';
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
  userFlyer?: Pick<UserFlyerRow, keyof ViewerFlyerStatusDto>;
}

export type StoredFlyerRow = MongoDoc<Flyer>;
export type ScanRow = Pick<StoredFlyerRow, keyof typeof scanFields>;
export type FlyerRow = Pick<StoredFlyerRow, keyof typeof catalogFields> & StatusesRow;
export type HighlightRow = Pick<StoredFlyerRow, '_id' | 'images'> & { releases: ReleaseLinkRow[] };
type FlyerReleaseRow = Pick<MongoDoc<Release>, '_id' | 'date' | 'releaseType' | 'note'> & {
  film: MongoDoc<FilmSummaryDto> | null;
  distributors: MongoDoc<DistributorLinkDto>[];
};
export type FlyerPassportRow = Omit<Pick<StoredFlyerRow, keyof typeof passportFields>, 'tags' | 'releases'> & {
  tags: TagRow[];
  releases: FlyerReleaseRow[];
};
export type FlyerEditRow = FlyerPassportRow &
  Pick<StoredFlyerRow, Exclude<keyof typeof largeFields, keyof typeof passportFields>>;
export type FlyerDetailsRow = FlyerEditRow & StatusesRow;
type CollectionFlyerRow = Pick<StoredFlyerRow, keyof typeof collectionFields>;
export interface CollectionPageRow extends PageDto<CollectionFlyerRow> {
  releases: Pick<MongoDoc<Release>, '_id' | 'date' | 'film'>[];
  films: NonNullable<ReleaseLinkRow['film']>[];
  statuses: MongoDoc<StatusesRow>[];
}
export type ExchangeFlyerRow = Omit<Pick<StoredFlyerRow, keyof typeof exchangeFields>, 'releases'> &
  StatusesRow & {
    releases: ReleaseLinkRow[];
  };
