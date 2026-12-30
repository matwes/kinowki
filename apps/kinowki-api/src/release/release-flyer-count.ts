import type { Connection, Types } from 'mongoose';

import type { WriteSession } from '../catalog-write/catalog-writes';
import { mongoDatabase } from '../utils/mongo-database';
import type { Release } from './release.schema';

type CountedRelease = Pick<Release, 'film' | 'distributors' | 'date' | 'flyerCount'> & { _id: Types.ObjectId };

// Recount from links rather than applying deltas. One flyer may belong to several releases.
export async function refreshReleaseFlyerCounts(connection: Connection, ids: Types.ObjectId[], session?: WriteSession) {
  if (!ids.length) return [];
  const releases = mongoDatabase(connection).collection('releases');
  const rows = await releases
    .aggregate<CountedRelease>(
      [
        { $match: { _id: { $in: ids } } },
        {
          $lookup: {
            from: 'flyers',
            localField: '_id',
            foreignField: 'releases',
            pipeline: [{ $count: 'count' }],
            as: 'flyerStats',
          },
        },
        {
          $project: {
            film: 1,
            distributors: 1,
            date: 1,
            flyerCount: { $ifNull: [{ $first: '$flyerStats.count' }, 0] },
          },
        },
      ],
      { session }
    )
    .toArray();
  if (!rows.length) return rows;
  const result = await releases.bulkWrite(
    rows.map(({ _id, flyerCount }) => ({
      updateOne: { filter: { _id }, update: { $set: { flyerCount } } },
    })),
    { session }
  );
  if (!result.isOk() || result.matchedCount !== rows.length) throw new Error('Release flyer counts not confirmed');
  return rows;
}
