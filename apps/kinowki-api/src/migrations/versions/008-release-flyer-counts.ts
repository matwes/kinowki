import type { Types } from 'mongoose';

import { refreshReleaseFlyerCounts } from '../../release/release-flyer-count';
import { mongoDatabase } from '../../utils/mongo-database';
import type { Migration } from '../migration';

export const seedReleaseFlyerCounts: Migration = {
  id: '008-release-flyer-counts',
  async run(connection) {
    const releases = mongoDatabase(connection).collection('releases');
    const ids: Types.ObjectId[] = [];
    // The _id order stays stable while the backfill updates the same collection.
    for await (const { _id } of releases.find({}, { projection: { _id: 1 } }).sort({ _id: 1 })) {
      ids.push(_id);
      if (ids.length === 500) {
        await refreshReleaseFlyerCounts(connection, ids);
        ids.length = 0;
      }
    }
    await refreshReleaseFlyerCounts(connection, ids);
  },
};
