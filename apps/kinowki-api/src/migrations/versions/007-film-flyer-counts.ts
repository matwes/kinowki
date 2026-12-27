import type { Types } from 'mongoose';

import { refreshFilmFlyerCounts } from '../../catalog-write/film-flyer-counts';
import { mongoDatabase } from '../../utils/mongo-database';
import type { Migration } from '../migration';

export const seedFilmFlyerCounts: Migration = {
  id: '007-film-flyer-counts',
  async run(connection) {
    const films = mongoDatabase(connection).collection('films');
    const ids: Types.ObjectId[] = [];
    // Include films with no releases. The indexed cursor stays stable while counts change.
    for await (const { _id } of films.find({}, { projection: { _id: 1 } }).sort({ _id: 1 })) {
      ids.push(_id);
      if (ids.length === 500) {
        await refreshFilmFlyerCounts(connection, ids);
        ids.length = 0;
      }
    }
    await refreshFilmFlyerCounts(connection, ids);
    await films.createIndex(
      { title: 1, _id: 1, flyerCount: 1 },
      { collation: { locale: 'pl', strength: 1 }, partialFilterExpression: { flyerCount: { $gt: 0 } } }
    );
  },
};
