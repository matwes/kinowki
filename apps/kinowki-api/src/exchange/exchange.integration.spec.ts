import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { type Connection, Types } from 'mongoose';

import { type ApiResponseDto, type ExchangeCollectorDto, type ExchangePageDto, UserFlyerStatus } from '@kinowki/shared';

import { integration, testMongoUrl } from '../../test/mongo';
import { ApiHttpModule } from '../http/api-http.module';
import { UserModule } from '../user/user.module';

integration('Exchange directory (MongoDB)', () => {
  let app: INestApplication;
  let db: Connection;
  let url: string;
  const { HAVE, TRADE, WANT, UNWANTED } = UserFlyerStatus;
  const [me, both, many, old, disabled] = Array.from({ length: 5 }, () => new Types.ObjectId());
  const ids = Array.from({ length: 6 }, () => new Types.ObjectId());
  const headers = { 'x-test-user': 'me' };
  const countedUsers: string[][] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ApiHttpModule,
        MongooseModule.forRoot(testMongoUrl(), { dbName: 'exchange_page_' + randomUUID(), monitorCommands: true }),
        UserModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use((req: { headers: Record<string, string>; user?: { _id: string } }, _res: unknown, next: () => void) => {
      if (req.headers['x-test-user']) req.user = { _id: String(me) };
      next();
    });
    await app.listen(0, '127.0.0.1');
    url = (await app.getUrl()) + '/exchange/collectors';
    db = app.get<Connection>(getConnectionToken());
    const profiles = [
      { _id: me, name: 'Zenon' },
      { _id: both, name: 'Łukasz', city: 'Gdańsk' },
      { _id: many, name: 'Adam' },
      { _id: old, name: 'Anna', city: 'Gdańsk' },
      { _id: disabled, name: 'Ukryty' },
      ...Array.from({ length: 13 }, (_, i) => ({ _id: new Types.ObjectId(), name: 'Empty ' + i })),
    ];
    await db.collection('users').insertMany(
      profiles.map((profile) => ({
        ...profile,
        email: profile.name + '@example.test',
        password: 'private',
        isActive: !profile._id.equals(disabled),
        haveTotal: 999,
      }))
    );
    await db.collection('flyers').insertMany(ids.map((_id) => ({ _id })));
    const entries = (user: Types.ObjectId, statuses: UserFlyerStatus[]) =>
      statuses.map((status, i) => ({
        user,
        flyer: ids[i],
        status,
        note: 'private',
        activityAt: user === old ? new Date('2020-01-01') : new Date(),
        ...(user === both && i === 0 && { inCollection: false }),
      }));
    await db
      .collection('userflyers')
      .insertMany([
        ...entries(me, [WANT, WANT, TRADE, TRADE, HAVE]),
        ...entries(both, [TRADE, UNWANTED, WANT, WANT]),
        ...entries(many, [TRADE, TRADE, HAVE, HAVE]),
        ...entries(old, [WANT]),
        ...entries(disabled, [TRADE]),
      ]);
    // Capture only the batches for which the directory actually joins status totals.
    db.getClient().on('commandStarted', ({ command }) => {
      const batch = command.pipeline?.[0]?.$match?._id?.$in;
      if (command.aggregate === 'users' && batch) countedUsers.push(batch.map(String));
    });
  }, 30000);

  afterAll(async () => {
    if (db?.readyState === 1) await db.dropDatabase();
    await app?.close();
  });

  async function page(query: string, signedIn = true): Promise<ExchangePageDto> {
    const response = await fetch(url + '?' + query, { headers: signedIn ? headers : {} });
    expect(response.status).toBe(200);
    return response.json();
  }

  async function detail(user: Types.ObjectId, signedIn = true): Promise<ExchangeCollectorDto> {
    const response = await fetch(url + '/' + user, { headers: signedIn ? headers : {} });
    expect(response.status).toBe(200);
    const result: ApiResponseDto<ExchangeCollectorDto> = await response.json();
    return result.data;
  }

  it('ranks the entire active tab, then counts only the requested rows and omits the private tabs', async () => {
    countedUsers.length = 0;
    const second = await page('activity=active&first=1&rows=1');
    expect(second).toMatchObject({
      totalRecords: 3,
      counts: { all: 17, active: 3, archive: 14 },
      data: [
        {
          _id: String(both),
          incoming: 1,
          outgoing: 2,
          haveTotal: 0,
          tradeTotal: 1,
          wantTotal: 2,
          recentlyActive: true,
        },
      ],
    });
    expect(countedUsers).toEqual([[String(both)]]);
    expect(second.data[0]).not.toHaveProperty('otherTotals');
    expect(JSON.stringify(second)).not.toContain('private');
    expect((await page('activity=active&rows=1')).data[0]._id).toBe(String(me));
    expect((await page('activity=archive&first=99')).data).toEqual([]);
  });

  it('filters Polish names and cities before computing activity counts, including never-active collectors', async () => {
    expect((await page('name=LUKASZ')).data.map((row) => row._id)).toEqual([String(both)]);
    expect(await page('name=gdansk&activity=archive')).toMatchObject({
      counts: { all: 2, active: 1, archive: 1 },
      totalRecords: 1,
      data: [{ _id: String(old), recentlyActive: false }],
    });
    const guest = await page('sort=incoming', false);
    expect(guest.data).toHaveLength(15);
    expect(guest.data[0]).toMatchObject({ _id: String(many), incoming: 0, outgoing: 0 });
    expect(guest.data.filter((row) => row.name.startsWith('Empty')).every((row) => row.recentlyActive === false)).toBe(
      true
    );
    expect(JSON.stringify(guest)).not.toContain('otherTotals');
  });

  it('preserves the viewer pin and global order for every sort', async () => {
    for (const sort of ['name', 'incoming', 'outgoing', 'have', 'score']) {
      const result = await page('activity=active&sort=' + sort);
      const next = sort === 'outgoing' || sort === 'score' ? [both, many] : [many, both];
      expect(result.data.map((row) => row._id)).toEqual([me, ...next].map(String));
    }
    expect((await page('sort=have&rows=1', false)).data[0]._id).toBe(String(many));
  });

  it('fetches private tabs only on signed-in details and reflects membership changes without changing matches', async () => {
    expect(await detail(both)).toMatchObject({
      incoming: 1,
      outgoing: 2,
      haveTotal: 0,
      tradeTotal: 1,
      otherTotals: { unmarked: 2, unwanted: 1 },
    });
    const guest = await detail(both, false);
    expect(guest).not.toHaveProperty('otherTotals');
    expect(guest).toMatchObject({ incoming: 0, outgoing: 0 });
    expect(await detail(me)).toMatchObject({ incoming: 0, outgoing: 0, haveTotal: 3, tradeTotal: 2 });
    await db.collection('userflyers').updateOne({ user: both, flyer: ids[0] }, { $unset: { inCollection: 1 } });
    try {
      expect(await detail(both)).toMatchObject({
        incoming: 1,
        outgoing: 2,
        haveTotal: 1,
        tradeTotal: 1,
        otherTotals: { unmarked: 2 },
      });
    } finally {
      await db.collection('userflyers').updateOne({ user: both, flyer: ids[0] }, { $set: { inCollection: false } });
    }
  });

  it('does not expose disabled accounts and rejects invalid query fields', async () => {
    expect((await fetch(url + '/' + disabled, { headers })).status).toBe(404);
    for (const suffix of ['/invalid', '?rows=0', '?sort=wrong', '?activity=bad', '?user=' + me]) {
      expect((await fetch(url + suffix, { headers })).status).toBe(400);
    }
  });
});
