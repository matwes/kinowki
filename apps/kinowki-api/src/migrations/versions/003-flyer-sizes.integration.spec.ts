import { randomUUID } from 'node:crypto';

import { createConnection, mongo, type Connection } from 'mongoose';

import { flyerSizeGroup } from '@kinowki/shared';

import { integration, testMongoUrl } from '../../../test/mongo';
import { mongoDatabase } from '../../utils/mongo-database';
import { MigrationRunner } from '../migration-runner.service';
import { seedFlyerSizes } from './003-flyer-sizes';

integration('Flyer size migration (MongoDB)', () => {
  let connection: Connection;
  let db: mongo.Db;
  let runner: MigrationRunner;
  const formats = () =>
    db.collection<{ width: number; height: number; name?: string; isDefault: boolean; revision: number }>('flyersizes');
  const history = () => db.collection<{ _id: string; completedAt: Date }>('migrations');
  const counters = () => db.collection<{ _id: string; value: number }>('counters');

  beforeEach(async () => {
    connection = await createConnection(testMongoUrl(), { dbName: 'size_migration_' + randomUUID() }).asPromise();
    db = mongoDatabase(connection);
    runner = new MigrationRunner(connection);
  });

  afterEach(async () => {
    if (connection?.readyState === 1) await connection.dropDatabase();
    await connection?.close();
  });

  it('converts all original IDs, preserves null and absent values and enforces dictionary constraints', async () => {
    const ids = [...Array.from({ length: 36 }, (_, i) => 101 + i), ...Array.from({ length: 59 }, (_, i) => 500 + i)];
    const flyers = db.collection('flyers');
    await flyers.insertMany([...ids.map((size) => ({ size, original: size, revision: 3 })), { size: null }, {}]);
    await runner.apply(seedFlyerSizes);
    expect(await flyers.indexes()).toContainEqual(expect.objectContaining({ key: { size: 1 } }));
    const sizes = formats();
    const rows = await sizes.find().toArray();
    expect(rows).toHaveLength(95);
    expect(await sizes.countDocuments({ legacyId: { $exists: true } })).toBe(0);
    expect(await sizes.countDocuments({ isDefault: false })).toBe(94);
    expect(await sizes.findOne({ isDefault: true })).toMatchObject({ name: 'A6', width: 105, height: 150 });
    expect(await sizes.findOne({ name: 'A5' })).toMatchObject({ width: 150, height: 210 });
    expect(await sizes.findOne({ name: 'A4' })).toMatchObject({ width: 210, height: 295 });
    const byId = new Map(rows.map((row) => [row._id.toHexString(), row]));
    const all = await flyers.find({ revision: 3 }).toArray();
    expect(new Set(all.map(({ size }) => size.toHexString())).size).toBe(95);
    for (const { size, original } of all) {
      expect(size).toBeInstanceOf(mongo.ObjectId);
      const item = byId.get(size.toHexString());
      if (!item) throw new Error('Dangling ObjectId for size ' + original);
      const { width, height } = item;
      expect(width <= height && width % 5 === 0 && height % 5 === 0).toBe(true);
      const smaller = original < 500 || original === 510 || original === 512;
      expect(flyerSizeGroup(width, height)).toBe(smaller ? 'smaller' : original === 500 ? 'a6' : 'larger');
    }
    expect(await flyers.countDocuments({ size: { $type: 'null' } })).toBe(1);
    expect(await flyers.countDocuments({ size: { $exists: false } })).toBe(1);
    expect(await counters().countDocuments()).toBe(0);

    const other = { width: 10, height: 10, isDefault: false, revision: 0 };
    for (const conflict of [{ width: 50, height: 150 }, { name: 'A6' }, { isDefault: true }]) {
      await expect(sizes.insertOne({ ...other, ...conflict })).rejects.toMatchObject({ code: 11000 });
    }
    await seedFlyerSizes.run(connection);
    expect(await sizes.find().toArray()).toEqual(rows);
  });

  it('upgrades the earlier numeric development build, keeping edits, custom formats and deletions', async () => {
    await history().insertOne({ _id: '003-flyer-sizes', completedAt: new Date() });
    const numeric = db.collection<{ _id: number; width: number; height: number; revision: number; name?: string }>(
      'flyersizes'
    );
    await numeric.insertMany([
      { _id: 500, name: 'A6', width: 105, height: 150, revision: 0 },
      { _id: 510, name: 'Zakładka', width: 50, height: 150, revision: 4 },
      { _id: 559, width: 60, height: 125, revision: 1 },
    ]);
    await counters().insertMany([
      { _id: 'flyersizes', value: 559 },
      { _id: 'other', value: 12 },
    ]);
    const flyers = db.collection('flyers');
    await flyers.insertMany([
      { size: 510, note: 'edited' },
      { size: 559, note: 'custom' },
    ]);
    await runner.apply(seedFlyerSizes);
    expect(await formats().countDocuments()).toBe(3);
    const edited = await flyers.findOne({ note: 'edited' });
    const custom = await flyers.findOne({ note: 'custom' });
    expect(await formats().findOne({ _id: edited?.size })).toMatchObject({
      name: 'Zakładka',
      revision: 4,
      isDefault: false,
    });
    expect(await formats().findOne({ _id: custom?.size })).toMatchObject({
      width: 60,
      height: 125,
      revision: 1,
      isDefault: false,
    });
    expect(await counters().find().toArray()).toEqual([{ _id: 'other', value: 12 }]);
    expect(await history().findOne({ _id: seedFlyerSizes.id })).toHaveProperty('completedAt');
  });

  it('resumes after the dictionary switch with only part of the flyers converted', async () => {
    const a6 = new mongo.ObjectId();
    await db
      .collection('flyersizes')
      .insertOne({ _id: a6, legacyId: 500, width: 105, height: 150, name: 'A6', isDefault: true, revision: 0 });
    await db.collection('flyers').insertMany([{ size: a6 }, { size: 500 }]);
    await runner.apply(seedFlyerSizes);
    expect(await db.collection('flyers').countDocuments({ size: a6 })).toBe(2);
    expect(await formats().findOne({ _id: a6 })).not.toHaveProperty('legacyId');
    expect(await formats().countDocuments()).toBe(1);
  });

  it.each([[999], ['500'], [[500]], [new mongo.ObjectId()]])(
    'refuses invalid references (%j) before changing any flyer',
    async (size) => {
      const flyers = db.collection('flyers');
      const { insertedId } = await flyers.insertOne({ size });
      const valid = await flyers.insertOne({ size: 500 });
      await expect(runner.apply(seedFlyerSizes)).rejects.toThrow(String(insertedId));
      expect(await flyers.findOne({ _id: valid.insertedId })).toMatchObject({ size: 500 });
      expect(await history().findOne({ _id: seedFlyerSizes.id })).toBeNull();
      await flyers.deleteOne({ _id: insertedId });
      await runner.apply(seedFlyerSizes);
      expect(await flyers.countDocuments({ size: { $type: 'objectId' } })).toBe(1);
    }
  );
});
