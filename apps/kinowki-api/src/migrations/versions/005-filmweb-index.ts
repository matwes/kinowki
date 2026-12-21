import { mongoDatabase } from '../../utils/mongo-database';
import type { Migration } from '../migration';

export const createFilmwebIndex: Migration = {
  id: '005-filmweb-index',
  async run(connection) {
    await mongoDatabase(connection)
      .collection('films')
      .createIndex({ filmweb: 1 }, { unique: true, partialFilterExpression: { filmweb: { $type: 'number' } } });
  },
};
