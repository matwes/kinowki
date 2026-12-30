import { randomUUID } from 'node:crypto';

import { createConnection } from 'mongoose';

import { integration, testMongoUrl } from '../../test/mongo';
import { Session, SessionSchema } from '../auth/session.schema';
import { hashResetToken } from '../user/reset-token';
import { User, UserSchema } from '../user/user.schema';
import { mongoDatabase } from '../utils/mongo-database';
import { MigrationRunner } from './migration-runner.service';
import { seedFlyerSizes } from './versions/003-flyer-sizes';
import { seedExchangeActivity } from './versions/004-exchange-activity';
import { seedFirstScan } from './versions/006-first-scan';
import { seedFilmFlyerCounts } from './versions/007-film-flyer-counts';
import { seedReleaseFlyerCounts } from './versions/008-release-flyer-counts';

integration('Versioned migrations (MongoDB)', () => {
  const db = createConnection();
  const second = createConnection();
  const dbName = 'migration_test_' + randomUUID();
  const firstRunner = new MigrationRunner(db);
  const secondRunner = new MigrationRunner(second);
  const history = () =>
    mongoDatabase(db).collection<{ _id: string; completedAt?: Date; owner?: string; leaseUntil?: Date }>('migrations');

  beforeAll(async () => {
    for (const connection of [db, second]) {
      await connection.openUri(testMongoUrl(), { dbName, autoIndex: false });
      connection.model(User.name, UserSchema);
      connection.model(Session.name, SessionSchema);
    }
  }, 30000);

  afterAll(async () => {
    if (db.readyState === 1) await db.dropDatabase();
    await Promise.all([db.close(), second.close()]);
  });

  it('hashes legacy tokens once, preserves newer hashes and builds indexes without dropping custom ones', async () => {
    const users = db.collection('users');
    const token = 'a'.repeat(64);
    const digest = hashResetToken('b'.repeat(64));
    await users.insertMany([
      { name: 'legacy', email: 'legacy@example.test', resetPasswordToken: token },
      { name: 'new', email: 'new@example.test', resetPasswordToken: digest },
    ]);
    await users.createIndex({ city: 1 });
    await firstRunner.onModuleInit();
    expect((await users.findOne({ name: 'legacy' }))?.resetPasswordToken).toBe(hashResetToken(token));
    expect((await users.findOne({ name: 'new' }))?.resetPasswordToken).toBe(digest);
    expect(await users.indexes()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: { city: 1 } }),
        expect.objectContaining({ key: { email: 1 }, unique: true }),
      ])
    );
    expect(await db.collection('sessions').indexes()).toContainEqual(
      expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 })
    );
    const before = await history().find().sort({ _id: 1 }).toArray();
    expect(before.map((entry) => entry._id)).toEqual(
      expect.arrayContaining([
        seedFlyerSizes.id,
        seedExchangeActivity.id,
        seedFirstScan.id,
        seedFilmFlyerCounts.id,
        seedReleaseFlyerCounts.id,
      ])
    );
    expect(await db.collection('userflyers').indexes()).toContainEqual(
      expect.objectContaining({ key: { user: 1, activityAt: -1 } })
    );
    for (const entry of before)
      expect(entry).toMatchObject({ completedAt: expect.any(Date), durationMs: expect.any(Number) });
    await secondRunner.onModuleInit();
    expect(await history().find().sort({ _id: 1 }).toArray()).toEqual(before);
  });

  it('rebuilds counts across batches, including empty films and repeated references, on retry', async () => {
    const database = mongoDatabase(db);
    const films = database.collection('films');
    const { insertedIds: ids } = await films.insertMany(
      Array.from({ length: 501 }, (_, i) => ({ title: 'Test ' + i, revision: 3, flyerCount: 99 }))
    );
    const releases = database.collection('releases');
    const { insertedIds: dates } = await releases.insertMany([
      { film: ids[0] },
      { film: ids[0] },
      { film: ids[1] },
      { film: ids[500] },
    ]);
    const flyers = database.collection('flyers');
    await flyers.insertMany([{ releases: [dates[0], dates[0], dates[1], dates[3]] }, { releases: [dates[0]] }]);
    await seedFilmFlyerCounts.run(db);
    await seedFilmFlyerCounts.run(db);
    expect(await films.findOne({ _id: ids[0] })).toMatchObject({ flyerCount: 3, revision: 3 });
    expect(await films.findOne({ _id: ids[500] })).toMatchObject({ flyerCount: 1, revision: 3 });
    expect(await films.countDocuments({ flyerCount: 0 })).toBe(499);
    expect(await films.indexes()).toContainEqual(
      expect.objectContaining({
        key: { title: 1, _id: 1, flyerCount: 1 },
        partialFilterExpression: { flyerCount: { $gt: 0 } },
      })
    );
  });

  it('rebuilds release counts across batches without changing revisions and deduplicates links on retry', async () => {
    const database = mongoDatabase(db);
    const releases = database.collection('releases');
    const { insertedIds: ids } = await releases.insertMany(
      Array.from({ length: 501 }, () => ({ revision: 3, flyerCount: 99 }))
    );
    await database
      .collection('flyers')
      .insertMany([{ releases: [ids[0], ids[0], ids[500]], images: [] }, { releases: [ids[0]] }]);
    await seedReleaseFlyerCounts.run(db);
    await seedReleaseFlyerCounts.run(db);
    expect(await releases.findOne({ _id: ids[0] })).toMatchObject({ flyerCount: 2, revision: 3 });
    expect(await releases.findOne({ _id: ids[500] })).toMatchObject({ flyerCount: 1, revision: 3 });
    expect(await releases.countDocuments({ revision: 3, flyerCount: 0 })).toBe(499);
  });

  it('dates only scanned flyers, preserves previously recorded dates and retires the highlight index on retry', async () => {
    const flyers = mongoDatabase(db).collection('flyers');
    const createdAt = new Date('2000-01-02');
    const firstScanAt = new Date('2024-12-01');
    const blank = { original: 'blank' };
    const scan = { original: 'back.jpg' };
    const { insertedIds } = await flyers.insertMany([
      { createdAt, images: [blank, scan], highlight: true, revision: 6 },
      { createdAt, images: [blank, { original: '' }], highlight: false },
      { createdAt, images: [] },
      { images: [scan] },
      { createdAt, images: [scan], firstScanAt },
    ]);
    await flyers.createIndex({ highlight: 1 });
    await seedFirstScan.run(db);
    await seedFirstScan.run(db);
    expect(await flyers.indexExists('highlight_1')).toBe(false);
    expect(await flyers.indexes()).toContainEqual(expect.objectContaining({ key: { firstScanAt: -1, _id: -1 } }));
    expect(await flyers.countDocuments({ highlight: { $exists: true } })).toBe(0);
    expect(await flyers.findOne({ _id: insertedIds[0] })).toMatchObject({
      firstScanAt: createdAt,
      revision: 6,
      images: [blank, scan],
    });
    expect(await flyers.countDocuments({ firstScanAt: { $exists: true } })).toBe(3);
    expect(await flyers.findOne({ _id: insertedIds[3] })).toMatchObject({ firstScanAt: insertedIds[3].getTimestamp() });
    expect(await flyers.findOne({ _id: insertedIds[4] })).toMatchObject({ firstScanAt });
  });

  it('serializes competing processes and never records failed work as complete', async () => {
    const run = jest.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
    });
    const job = { id: 'concurrent', run };
    await Promise.all([firstRunner.apply(job), secondRunner.apply(job)]);
    expect(run).toHaveBeenCalledTimes(1);

    const retry = {
      id: 'retry',
      run: jest.fn().mockRejectedValueOnce(new Error('interrupted')).mockResolvedValue(undefined),
    };
    await expect(firstRunner.apply(retry)).rejects.toThrow('interrupted');
    expect(await history().findOne({ _id: retry.id })).toBeNull();
    await secondRunner.apply(retry);
    expect(await history().findOne({ _id: retry.id })).toMatchObject({ completedAt: expect.any(Date) });
  });

  it('allows takeover after a crash and prevents an old owner from confirming a lost lease', async () => {
    await history().insertOne({ _id: 'stale', owner: 'old', leaseUntil: new Date(0) });
    await firstRunner.apply({ id: 'stale', run: () => Promise.resolve() });
    expect(await history().findOne({ _id: 'stale' })).toMatchObject({ completedAt: expect.any(Date) });

    const id = 'lost';
    await expect(
      firstRunner.apply({
        id,
        run: async () => {
          await history().updateOne({ _id: id }, { $set: { owner: 'new' } });
        },
      })
    ).rejects.toThrow('not confirmed');
    expect(await history().findOne({ _id: id })).toMatchObject({ owner: 'new' });
    expect((await history().findOne({ _id: id }))?.completedAt).toBeUndefined();
  });
});
