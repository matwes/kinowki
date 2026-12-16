import { mongo } from 'mongoose';

import { mongoDatabase } from '../../utils/mongo-database';
import type { Migration } from '../migration';

// Only the migration needs the old numeric IDs. Dimensions are in mm, shorter side first.
const sizes: [id: number, width: number, height: number, name?: string][] = [
  [101, 25, 50],
  [102, 30, 60],
  [103, 35, 45],
  [104, 40, 40],
  [105, 40, 70],
  [106, 40, 80],
  [107, 40, 90],
  [108, 45, 90],
  [109, 75, 80],
  [110, 50, 50],
  [111, 50, 105],
  [112, 90, 95],
  [113, 50, 75],
  [114, 55, 55],
  [115, 55, 80],
  [116, 55, 85],
  [117, 60, 110],
  [118, 60, 60],
  [119, 65, 65],
  [120, 70, 70],
  [121, 70, 100],
  [122, 75, 75],
  [123, 75, 100],
  [124, 75, 105],
  [125, 80, 80],
  [126, 85, 85],
  [127, 90, 90],
  [128, 90, 125],
  [129, 95, 95],
  [130, 95, 115],
  [131, 95, 120],
  [132, 100, 100],
  [133, 120, 120],
  [134, 130, 130],
  [135, 60, 90],
  [136, 55, 90],
  [500, 105, 150, 'A6'],
  [501, 150, 210, 'A5'],
  [502, 210, 295, 'A4'],
  [503, 40, 200],
  [504, 45, 200],
  [505, 50, 160],
  [506, 50, 180],
  [507, 50, 190],
  [508, 50, 195],
  [509, 50, 200],
  [510, 50, 150],
  [511, 75, 210],
  [512, 75, 150],
  [513, 90, 175],
  [514, 95, 165],
  [515, 95, 195],
  [516, 95, 200],
  [517, 95, 210],
  [518, 95, 205],
  [519, 100, 180],
  [520, 100, 185],
  [521, 100, 200],
  [522, 100, 210],
  [523, 100, 190],
  [524, 105, 170],
  [525, 105, 175],
  [526, 105, 195],
  [527, 105, 200],
  [528, 105, 185],
  [529, 115, 160],
  [530, 115, 165],
  [531, 115, 170],
  [532, 115, 175],
  [533, 105, 180],
  [534, 105, 215],
  [535, 120, 160],
  [536, 120, 210],
  [537, 120, 235],
  [538, 125, 170],
  [539, 125, 175],
  [540, 125, 185],
  [541, 130, 180],
  [542, 130, 190],
  [543, 130, 195],
  [544, 140, 200],
  [545, 140, 170],
  [546, 145, 155],
  [547, 120, 180],
  [548, 150, 150],
  [549, 150, 185],
  [550, 150, 205],
  [551, 170, 190],
  [552, 175, 175],
  [553, 180, 180],
  [554, 300, 300],
  [555, 115, 180],
  [556, 125, 180],
  [557, 135, 195],
  [558, 85, 205],
];

interface Size {
  _id: mongo.ObjectId;
  width: number;
  height: number;
  revision: number;
  name?: string;
  isDefault: boolean;
  legacyId?: number;
}

type LegacySize = Omit<Size, '_id' | 'legacyId' | 'isDefault'> & { _id: number };

function checkDefault(rows: Size[]) {
  const defaults = rows.filter((row) => row.isDefault);
  const a6 = defaults[0];
  if (defaults.length !== 1 || a6.name !== 'A6' || a6.width !== 105 || a6.height !== 150)
    throw new Error('Expected exactly one default A6 flyer size (105 × 150 mm)');
}

// Group by value to check every document without transferring every flyer to the API.
// Unlike distinct(), grouping also detects malformed array references.
async function checkReferences(db: mongo.Db, rows: Size[], allowLegacy: boolean) {
  const known = new Set(rows.map(({ _id }) => _id.toHexString()));
  const numeric = new Set(rows.map(({ legacyId }) => legacyId));
  const refs = db
    .collection('flyers')
    .aggregate<{ _id: unknown; flyer: mongo.ObjectId }>([{ $group: { _id: '$size', flyer: { $first: '$_id' } } }]);
  for await (const { _id: size, flyer } of refs) {
    if (size === null) continue;
    if (size instanceof mongo.ObjectId && known.has(size.toHexString())) continue;
    if (allowLegacy && typeof size === 'number' && numeric.has(size)) continue;
    const value = typeof size === 'number' || size instanceof mongo.ObjectId ? size : 'malformed value';
    throw new Error(`Invalid size reference on flyer ${flyer}: ${value}`);
  }
}

// Prepare the complete dictionary before switching away from the numeric version.
// Until rename succeeds, no flyer references the staging collection. A retry can rebuild it.
async function install(db: mongo.Db, previous: LegacySize[]) {
  const source = previous.length
    ? previous
    : sizes.map(([_id, width, height, name]) => ({ _id, width, height, ...(name && { name }), revision: 0 }));
  const rows = source.map(({ _id: legacyId, ...fields }) => ({
    ...fields,
    _id: new mongo.ObjectId(),
    legacyId,
    isDefault: legacyId === 500,
  }));
  checkDefault(rows);
  await checkReferences(db, rows, true);

  const incoming = db.collection<Size>('flyersizes_003_incoming');
  await incoming.deleteMany({ legacyId: { $exists: true } });
  await incoming.createIndex({ width: 1, height: 1 }, { unique: true });
  await incoming.createIndex({ name: 1 }, { unique: true, partialFilterExpression: { name: { $type: 'string' } } });
  await incoming.createIndex({ isDefault: 1 }, { unique: true, partialFilterExpression: { isDefault: true } });
  const result = await incoming.insertMany(rows);
  if (!result.acknowledged || result.insertedCount !== rows.length || (await incoming.countDocuments()) !== rows.length)
    throw new Error('Unconfirmed flyer size dictionary');
  await incoming.rename('flyersizes', { dropTarget: true });
}

export const seedFlyerSizes: Migration = {
  // The numeric development build already recorded "003-flyer-sizes" on some local databases.
  id: '003-flyer-sizes-object-id',
  async run(connection) {
    const db = mongoDatabase(connection);
    // Existing installations may have completed 002 before the size index was declared.
    await db.collection('flyers').createIndex({ size: 1 });
    const formats = db.collection<Size>('flyersizes');
    const previous = await db.collection<LegacySize | Size>('flyersizes').find().toArray();
    const legacy = previous.filter(
      (row): row is LegacySize => typeof row._id === 'number' && Number.isSafeInteger(row._id) && row._id > 0
    );
    if (legacy.length === previous.length) await install(db, legacy);
    else if (!previous.every(({ _id }) => _id instanceof mongo.ObjectId))
      throw new Error('Unexpected or mixed flyer size ID types');

    // Keep the mapping on the new documents until all references have been verified.
    // After an interruption only the remaining numeric references will still match.
    const rows = await formats.find().toArray();
    checkDefault(rows);
    const updates = rows.flatMap(({ _id, legacyId }) =>
      legacyId === undefined ? [] : [{ updateMany: { filter: { size: legacyId }, update: { $set: { size: _id } } } }]
    );
    if (updates.length) {
      if (!legacy.length && previous.length) await checkReferences(db, rows, true);
      await db.collection('flyers').bulkWrite(updates);
    }
    await checkReferences(db, rows, false);
    const cleanup = await formats.updateMany({ legacyId: { $exists: true } }, { $unset: { legacyId: '' } });
    if (!cleanup.acknowledged) throw new Error('Unconfirmed flyer size mapping cleanup');
    const counter = await db.collection<{ _id: string }>('counters').deleteOne({ _id: 'flyersizes' });
    if (!counter.acknowledged) throw new Error('Unconfirmed flyer size counter cleanup');
  },
};
