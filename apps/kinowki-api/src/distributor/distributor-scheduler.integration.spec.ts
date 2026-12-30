import { integration, testMongoUrl } from '../../test/mongo';
import { randomUUID } from 'node:crypto';
import { createConnection, Types } from 'mongoose';

import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Flyer, FlyerSchema } from '../flyer/flyer.schema';
import { seedReleaseFlyerCounts } from '../migrations/versions/008-release-flyer-counts';
import { Release, ReleaseSchema } from '../release/release.schema';
import { Distributor, DistributorSchema } from './distributor.schema';
import { DistributorSchedulerService } from './distributor-scheduler.service';
import * as statistics from './distributor-stats.service';

integration('Distributor statistics (MongoDB)', () => {
  const db = createConnection();
  const distributors = db.model(Distributor.name, DistributorSchema);
  const releases = db.model(Release.name, ReleaseSchema);
  const flyers = db.model(Flyer.name, FlyerSchema);
  const writes = new CatalogWrites(db);
  const stats = new statistics.DistributorStatsService(releases, distributors);
  const scheduler = () => new DistributorSchedulerService(db, writes, stats);
  const a = new Types.ObjectId();
  const b = new Types.ObjectId();
  const ids = Array.from({ length: 14 }, () => new Types.ObjectId());
  const commands: string[] = [];

  beforeAll(async () => {
    await db.openUri(testMongoUrl(), { dbName: 'distributor_test_' + randomUUID(), monitorCommands: true });
    await Promise.all([distributors.init(), releases.init(), flyers.init()]);
    db.getClient().on('commandStarted', ({ commandName, command }) => {
      if (['aggregate', 'distinct', 'find', 'update'].includes(commandName))
        commands.push(commandName + ' ' + command[commandName]);
    });
  });
  beforeEach(async () => {
    await db.collection('catalogCheckpoints').deleteMany({});
    await distributors.deleteMany({});
    await releases.deleteMany({});
    await flyers.deleteMany({});
    await distributors.insertMany([
      { _id: a, name: 'A' },
      { _id: b, name: 'B', releasesCount: 999, firstYear: 1999 },
    ]);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
  afterAll(async () => {
    if (db.readyState === 1) await db.dropDatabase();
    await db.close();
  });

  it('initializes every distributor once and counts just the ten most recent past releases for probability', async () => {
    jest.spyOn(statistics, 'todayUtc').mockReturnValue('2026-01-13');
    await releases.collection.insertMany(
      ids.map((_id, i) => ({
        _id,
        distributors: [a, a],
        date: '2026-01-' + String(i + 1).padStart(2, '0'),
      }))
    );
    await flyers.collection.insertMany([
      { releases: [ids[0], ids[1], ids[2], ids[11], ids[12], ids[13]] },
      { releases: [ids[11]] },
    ]);
    await seedReleaseFlyerCounts.run(db);
    await scheduler().onApplicationBootstrap();
    expect(await distributors.findById(a).lean()).toMatchObject({
      releasesCount: 14,
      pastReleasesCount: 12,
      pastReleasesWithFlyersCount: 4,
      pastReleasesWithFlyersPercent: 33,
      flyerProbability: 20,
      firstYear: 2026,
      lastYear: 2026,
    });
    expect(await distributors.findById(b).lean()).toMatchObject({ releasesCount: 0, firstYear: null, lastYear: null });
    commands.length = 0;
    await scheduler().onApplicationBootstrap();
    expect(commands).toEqual(['find catalogCheckpoints']);
  });

  it('catches up across restarts, including an unknown day, and only checks dates on idle nights', async () => {
    const clock = jest.spyOn(statistics, 'todayUtc').mockReturnValue('2026-01-30');
    await releases.collection.insertMany([
      { _id: ids[0], distributors: [a], date: '2026-01-30' },
      { _id: ids[1], distributors: [a], date: '2026-02-00' },
      { _id: ids[2], distributors: [b], date: '2026-02-03' },
    ]);
    await flyers.collection.insertOne({ releases: [ids[1]] });
    await seedReleaseFlyerCounts.run(db);
    await scheduler().onApplicationBootstrap();
    expect(await distributors.findById(a).lean()).toMatchObject({ pastReleasesCount: 0, flyerProbability: 0 });
    clock.mockReturnValue('2026-02-01');
    const restarted = scheduler();
    const refresh = jest.spyOn(stats, 'refresh');
    await restarted.onApplicationBootstrap();
    expect(refresh.mock.calls.map(([ids]) => ids)).toEqual([[a]]);
    expect(await distributors.findById(a).lean()).toMatchObject({ pastReleasesCount: 2, flyerProbability: 50 });
    clock.mockReturnValue('2026-02-02');
    commands.length = 0;
    await restarted.updateDistributorsData();
    expect(commands).toEqual(['distinct releases']);
    clock.mockReturnValue('2026-02-04');
    await scheduler().onApplicationBootstrap();
    expect(await distributors.findById(b).lean()).toMatchObject({ pastReleasesCount: 1 });
  });

  it('retries the same dates after a failed batch', async () => {
    const clock = jest.spyOn(statistics, 'todayUtc').mockReturnValue('2026-03-01');
    await releases.collection.insertOne({ distributors: [a], date: '2026-03-01' });
    const job = scheduler();
    await job.onApplicationBootstrap();
    clock.mockReturnValue('2026-03-02');
    jest.spyOn(distributors, 'bulkWrite').mockRejectedValueOnce(new Error('batch failed'));
    await expect(job.updateDistributorsData()).rejects.toThrow('batch failed');
    expect(await db.collection('catalogCheckpoints').findOne({})).toMatchObject({ before: '2026-03-01' });
    await job.updateDistributorsData();
    expect(await distributors.findById(a).lean()).toMatchObject({ pastReleasesCount: 1 });
    expect(await db.collection('catalogCheckpoints').findOne({})).toMatchObject({ before: '2026-03-02' });
  });
});
