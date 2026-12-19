import { mongoDatabase } from '../../utils/mongo-database';
import type { Migration } from '../migration';

export const seedExchangeActivity: Migration = {
  id: '004-exchange-activity',
  async run(connection) {
    const statuses = mongoDatabase(connection).collection('userflyers');
    // No historical edit dates exist. Give existing statuses one initial activity window.
    const result = await statuses.updateMany(
      { status: { $type: 'number' }, activityAt: { $exists: false } },
      { $currentDate: { activityAt: true } }
    );
    if (!result.acknowledged) throw new Error('Unconfirmed exchange activity migration');
    await statuses.createIndex({ user: 1, activityAt: -1 });
  },
};
