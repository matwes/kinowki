import { integration, testMongoUrl } from '../../test/mongo';
import { Flyer, FlyerSchema } from '../flyer/flyer.schema';
import { randomUUID } from 'node:crypto';
import { createConnection, Types } from 'mongoose';

import { UserFlyerFilter, UserFlyerStatus } from '@kinowki/shared';

import { seedExchangeActivity } from '../migrations/versions/004-exchange-activity';
import { UserFlyer, UserFlyerSchema } from '../user-flyer/user-flyer.schema';
import { UserFlyerService } from '../user-flyer/user-flyer.service';
import { User, UserSchema } from '../user/user.schema';
import { testUserService } from '../../test/user-service';
import { UserOfferService } from './user-offer.service';

integration('Live exchange (MongoDB)', () => {
  const db = createConnection();
  const statuses = db.model(UserFlyer.name, UserFlyerSchema);
  const users = db.model(User.name, UserSchema);
  const offers = new UserOfferService(statuses);
  const directory = testUserService(users);
  async function collector(id: string) {
    const { data } = await directory.getCollectors({ first: 0, rows: 10 });
    return data.find((user) => user._id === id);
  }
  const flyers = new UserFlyerService(statuses, db.model(Flyer.name, FlyerSchema), directory);
  const [me, other, empty] = Array.from({ length: 3 }, () => new Types.ObjectId().toString());
  const ids = Array.from({ length: 6 }, () => new Types.ObjectId());
  const { HAVE, TRADE, WANT, UNWANTED } = UserFlyerStatus;
  const { TRADE_MATCH, WANT_MATCH } = UserFlyerFilter;

  const page = (state: UserFlyerFilter, first = 0) => flyers.getPage({ state, user: other, first, rows: 1 }, me);

  beforeAll(async () => {
    await db.openUri(testMongoUrl(), { dbName: 'exchange_test_' + randomUUID() });
    await statuses.init();
    await users.insertMany(
      [me, other, empty].map((_id) => ({
        _id,
        name: _id,
        email: _id + '@example.test',
        password: 'unused',
        role: 'user',
        isActive: true,
      }))
    );
    await db
      .collection('flyers')
      .insertMany(
        ids.map((_id, index) => ({ _id, tags: [], releases: [], sortDate: '2026-01-01', sortName: 'Film ' + index }))
      );
    await db
      .collection('useroffers')
      .insertOne({ userTrade: new Types.ObjectId(me), userWant: new Types.ObjectId(other), count: 999 });
  });

  afterAll(async () => {
    if (db.readyState === 1) await db.dropDatabase();
    await db.close();
  });

  beforeEach(async () => {
    await statuses.deleteMany({});
    const pairs = [
      [TRADE, WANT],
      [TRADE, WANT],
      [WANT, TRADE],
      [HAVE, WANT],
      [UNWANTED, TRADE],
      [TRADE, TRADE],
    ];
    await statuses.insertMany(
      pairs.flatMap((pair, index) =>
        pair.map((status, side) => ({
          user: side ? other : me,
          flyer: ids[index],
          flyerName: 'Film ' + index,
          status,
        }))
      )
    );
  });

  it('starts existing collectors as active and refreshes only on a real status change', async () => {
    await seedExchangeActivity.run(db);
    expect((await collector(me))?.recentlyActive).toBe(true);
    expect((await collector(empty))?.recentlyActive).toBe(false);
    const old = new Date('2020-01-01');
    await statuses.updateMany({ user: me }, { $set: { activityAt: old } });
    await seedExchangeActivity.run(db);
    const row = await statuses.findOne({ user: me, flyer: ids[0] }).orFail();
    expect(row.activityAt).toEqual(old);
    expect((await collector(me))?.recentlyActive).toBe(false);
    const saved = await flyers.updateOwned(row.id, me, { note: '$status' });
    expect(saved.note).toBe('$status');
    await flyers.updateOwned(row.id, me, { status: TRADE, note: null });
    await flyers.create({ user: me, flyer: ids[0].toString(), status: TRADE });
    expect((await collector(me))?.recentlyActive).toBe(false);
    await flyers.updateOwned(row.id, me, { status: HAVE });
    expect((await collector(me))?.recentlyActive).toBe(true);
    await flyers.create({ user: empty, flyer: ids[0].toString(), status: UNWANTED });
    expect((await collector(empty))?.recentlyActive).toBe(true);
  });

  it('uses the last three months rather than the presence of any historical status', async () => {
    const day = 86_400_000;
    await statuses.updateMany({ user: me }, { $set: { activityAt: new Date(Date.now() - 94 * day) } });
    await statuses.updateOne({ user: other }, { $set: { activityAt: new Date(Date.now() - 88 * day) } });
    expect((await collector(me))?.recentlyActive).toBe(false);
    expect((await collector(other))?.recentlyActive).toBe(true);
  });

  it('counts a bulk addition but leaves activity unchanged when there is nothing to mark', async () => {
    expect(await flyers.markUnmarked(empty)).toBe(ids.length);
    expect((await collector(empty))?.recentlyActive).toBe(true);
    await statuses.updateMany({ user: empty }, { $set: { activityAt: new Date('2020-01-01') } });
    expect(await flyers.markUnmarked(empty)).toBe(0);
    expect((await collector(empty))?.recentlyActive).toBe(false);
  });

  it('counts both directions independently, including zeros and excluding self', async () => {
    expect(await offers.getOffers(me)).toEqual({
      activeUser: me,
      offers: {
        trade: { [other]: 2, [empty]: 0 },
        want: { [other]: 1, [empty]: 0 },
      },
    });
    expect((await offers.getOffers(other)).offers.want[me]).toBe(2);
    expect((await offers.getOffers(empty)).offers.trade).toEqual({ [other]: 0, [me]: 0 });
  });

  it('subtracts each marked flyer once and pages the selected collector’s unmarked flyers', async () => {
    await statuses.deleteMany({ user: other, flyer: { $in: [ids[1], ids[3]] } });
    const { data } = await directory.getCollectors({ first: 0, rows: 10 }, true);
    const totals = (id: string) => data.find((row) => row._id === id)?.otherTotals;
    expect(totals(me)).toEqual({ unwanted: 1, unmarked: 0 });
    expect(totals(other)).toEqual({ unwanted: 0, unmarked: 2 });
    expect(totals(empty)).toEqual({ unwanted: 0, unmarked: ids.length });
    expect(await collector(me)).not.toHaveProperty('otherTotals');

    const first = await page(UserFlyerFilter.UNMARKED);
    expect(first.totalRecords).toBe(2);
    expect(first.data).toHaveLength(1);
    expect(first.data[0]._id.toString()).toBe(ids[3].toString());
    expect(first.data[0].userFlyer?.status).toBe(HAVE);
    const second = await page(UserFlyerFilter.UNMARKED, 1);
    expect(second.data[0]._id.toString()).toBe(ids[1].toString());
    await flyers.create({ user: other, flyer: ids[3].toString(), status: WANT });
    expect((await page(UserFlyerFilter.UNMARKED)).totalRecords).toBe(1);
  });

  it('returns only the viewer’s personal status and note in the unwanted list', async () => {
    await statuses.updateOne({ user: me, flyer: ids[4] }, { note: 'private' });
    const query = { state: UserFlyerFilter.UNWANTED, user: me, first: 0, rows: 18 };
    const result = await flyers.getPage(query, other);
    expect(result.totalRecords).toBe(1);
    expect(result.data[0]._id.toString()).toBe(ids[4].toString());
    expect(result.data[0].userFlyer?.status).toBe(TRADE);
    expect(JSON.stringify(result)).not.toContain('private');
    expect((await flyers.getPage(query, me)).data[0].userFlyer?.note).toBe('private');
  });

  it('uses the selected collector’s direction and counts before pagination', async () => {
    const first = await page(WANT_MATCH);
    const second = await page(WANT_MATCH, 1);
    expect(first.totalRecords).toBe(2);
    expect(first.data[0]._id.toString()).toBe(ids[1].toString());
    expect(first.data[0].userFlyer?.status).toBe(TRADE);
    expect(second.data[0]._id.toString()).toBe(ids[0].toString());
    expect(await page(WANT_MATCH, 2)).toEqual({ data: [], totalRecords: 2 });
    const reverse = await page(TRADE_MATCH);
    expect(reverse.totalRecords).toBe(1);
    expect(reverse.data[0]._id.toString()).toBe(ids[2].toString());
    expect(await flyers.getPage({ state: TRADE_MATCH, user: other, first: 0, rows: 20 })).toEqual({
      data: [],
      totalRecords: 0,
    });
  });

  it('reflects edits and deletions directly and leaves legacy records untouched', async () => {
    const row = await statuses.findOne({ user: me, flyer: ids[1] }).orFail();
    await flyers.updateOwned(row.id, me, { note: 'Test' });
    expect((await offers.getOffers(me)).offers.trade[other]).toBe(2);
    await flyers.updateOwned(row.id, me, { status: HAVE });
    expect((await page(WANT_MATCH)).totalRecords).toBe(1);
    await statuses.deleteMany({ flyer: ids[0] });
    expect(await collector(other)).toMatchObject({ wantTotal: 2 });
    expect((await offers.getOffers(me)).offers.trade[other]).toBe(0);
    expect(await page(WANT_MATCH)).toEqual({ data: [], totalRecords: 0 });
    expect(await db.collection('useroffers').findOne({})).toMatchObject({ count: 999 });
  });

  it('reads the final totals after concurrent changes without updating the account', async () => {
    const rows = await statuses.find({ user: me }).sort({ flyer: 1 });
    await Promise.all(rows.map((row, i) => flyers.updateOwned(row.id, me, { status: i < 2 ? WANT : UNWANTED })));
    expect(await collector(me)).toMatchObject({ haveTotal: 0, tradeTotal: 0, wantTotal: 2 });
    expect(await users.findById(me).lean()).not.toHaveProperty('haveTotal');
  });

  it('includes items available to trade in the collection but excludes unwanted items', async () => {
    expect(await collector(empty)).toMatchObject({ haveTotal: 0, tradeTotal: 0, wantTotal: 0 });
    expect(await collector(me)).toMatchObject({ haveTotal: 4, tradeTotal: 3, wantTotal: 1 });
    for (const [state, total] of [
      [UserFlyerFilter.HAVE, 4],
      [UserFlyerFilter.TRADE, 3],
      [UserFlyerFilter.WANT, 1],
    ] as const) {
      expect((await flyers.getPage({ state, user: me, first: 0, rows: 20 })).totalRecords).toBe(total);
    }
  });
});
