import { scan } from '../../flyer/scan';
import { mongoDatabase } from '../../utils/mongo-database';
import type { Migration } from '../migration';

export const seedFirstScan: Migration = {
  id: '006-first-scan',
  async run(connection) {
    const flyers = mongoDatabase(connection).collection('flyers');
    // Historical scan dates were never recorded. Older imports may also lack createdAt.
    const dated = await flyers.updateMany({ firstScanAt: null, images: { $elemMatch: { original: scan } } }, [
      { $set: { firstScanAt: { $ifNull: ['$createdAt', { $toDate: '$_id' }] } } },
    ]);
    if (!dated.acknowledged) throw new Error('Unconfirmed first scan migration');
    await flyers.createIndex({ firstScanAt: -1, _id: -1 });
    if (await flyers.indexExists('highlight_1')) await flyers.dropIndex('highlight_1');
    const cleaned = await flyers.updateMany({ highlight: { $exists: true } }, { $unset: { highlight: 1 } });
    if (!cleaned.acknowledged) throw new Error('Unconfirmed highlight removal');
  },
};
