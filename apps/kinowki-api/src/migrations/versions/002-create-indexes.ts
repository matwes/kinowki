import type { Migration } from '../migration';

export const createIndexes: Migration = {
  id: '002-create-indexes',
  async run(connection) {
    // Bootstrap existing and new databases without dropping independently managed indexes.
    for (const model of Object.values(connection.models)) {
      await model.init();
      await model.createIndexes();
    }
  },
};
