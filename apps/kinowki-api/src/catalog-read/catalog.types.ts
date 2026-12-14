import type { Types } from 'mongoose';

import type { DistributorSummaryDto, TagDto } from '@kinowki/shared';

import type { CatalogFlyer } from '../flyer/catalog-fields';
import type { Release } from '../release/release.schema';
import type { UserFlyer } from '../user-flyer/user-flyer.schema';

type MongoDoc<T> = Omit<T, '_id'> & { _id: Types.ObjectId };
export type ReleaseRow = MongoDoc<Release> & { distributorDocs: MongoDoc<DistributorSummaryDto>[] };
export type FlyerRow = MongoDoc<CatalogFlyer> & {
  tagDocs: MongoDoc<TagDto>[];
  have: Types.ObjectId[];
  trade: Types.ObjectId[];
  want: Types.ObjectId[];
  userFlyer?: MongoDoc<UserFlyer>;
};
