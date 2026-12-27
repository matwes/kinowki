import type { Connection, Types } from 'mongoose';

import { mongoDatabase } from '../utils/mongo-database';
import type { WriteSession } from './catalog-writes';

export async function refreshFilmFlyerCounts(
  connection: Connection,
  filmIds: Types.ObjectId[],
  session?: WriteSession
) {
  if (!filmIds.length) return;
  const db = mongoDatabase(connection);
  const ids = [...new Map(filmIds.map((id) => [String(id), id])).values()];
  // Count each flyer once per release, including future releases and flyers without scans.
  const totals = await db
    .collection('releases')
    .aggregate<{ _id: Types.ObjectId; count: number }>(
      [
        { $match: { film: { $in: ids } } },
        {
          $lookup: {
            from: 'flyers',
            localField: '_id',
            foreignField: 'releases',
            pipeline: [{ $count: 'count' }],
            as: 'flyers',
          },
        },
        { $group: { _id: '$film', count: { $sum: { $first: '$flyers.count' } } } },
      ],
      { session }
    )
    .toArray();
  const byFilm = new Map(totals.map(({ _id, count }) => [String(_id), count]));
  const result = await db.collection('films').bulkWrite(
    ids.map((_id) => ({
      updateOne: { filter: { _id }, update: { $set: { flyerCount: byFilm.get(String(_id)) ?? 0 } } },
    })),
    { session }
  );
  if (!result.isOk() || result.matchedCount !== ids.length) throw new Error('Film flyer counts not confirmed');
}
