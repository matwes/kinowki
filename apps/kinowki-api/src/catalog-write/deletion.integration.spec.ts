import { ok } from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { type INestApplication, UnauthorizedException } from '@nestjs/common';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { type Connection, Types } from 'mongoose';

import type { UserDto } from '@kinowki/shared';
import { integration, testMongoUrl } from '../../test/mongo';
import { SessionService } from '../auth/session.service';
import { DistributorModule } from '../distributor/distributor.module';
import { FilmGroupModule } from '../film-group/film-group.module';
import { FilmGroupService } from '../film-group/film-group.service';
import { FlyerModule } from '../flyer/flyer.module';
import { ApiHttpModule } from '../http/api-http.module';
import { ReleaseModule } from '../release/release.module';
import { TagModule } from '../tag/tag.module';
import { Tag } from '../tag/tag.schema';
import { TagService } from '../tag/tag.service';
import { UnmarkedFlyersModule } from '../unmarked-flyers/unmarked-flyers.module';
import { UserFlyerModule } from '../user-flyer/user-flyer.module';
import { UserFlyerService } from '../user-flyer/user-flyer.service';
import { UserModule } from '../user/user.module';
import { UserService } from '../user/user.service';
import { supportsTransactions } from '../utils/mongo-database';

integration('Deleting references (MongoDB)', () => {
  let app: INestApplication;
  let db: Connection;
  const admin = new Types.ObjectId();
  const owner = new Types.ObjectId();
  const film = { title: 'Film', firstLetter: 'F', year: 2026, genres: [] };
  const release = { date: '2020-03-00', releaseType: 1, distributors: [] };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ApiHttpModule,
        ReleaseModule,
        FlyerModule,
        UserFlyerModule,
        MongooseModule.forRoot(testMongoUrl(), { dbName: 'deletion_' + randomUUID() }),
        FilmGroupModule,
        DistributorModule,
        TagModule,
        UserModule,
        UnmarkedFlyersModule,
      ],
      providers: [SessionService],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use(
      (
        req: { headers: Record<string, string>; user?: Pick<UserDto, '_id' | 'role'> },
        _res: unknown,
        next: () => void
      ) => {
        req.user = req.headers['x-member']
          ? { _id: String(owner), role: 'user' }
          : { _id: String(admin), role: 'admin' };
        next();
      }
    );
    await app.listen(0, '127.0.0.1');
    db = app.get<Connection>(getConnectionToken());
  }, 30000);

  afterAll(async () => {
    if (db?.readyState === 1) await db.dropDatabase();
    await app?.close();
  });

  async function send(
    method: string,
    path: string,
    body?: object,
    status = method === 'POST' ? 201 : 200,
    member = false
  ) {
    const response = await fetch((await app.getUrl()) + '/' + path, {
      method,
      headers: { 'content-type': 'application/json', ...(member ? { 'x-member': '1' } : {}) },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    expect(response.status).toBe(status);
    return result;
  }

  it('returns the same plain tag and group DTOs before HTTP serialization', async () => {
    for (const service of [app.get(TagService), app.get(FilmGroupService)]) {
      const row = await service.create({ name: 'Before' });
      expect(row).toStrictEqual({ _id: expect.any(String), name: 'Before', revision: 0 });
      expect(await service.get(row._id)).toStrictEqual(row);
      const updated = await service.update(row._id, { name: 'After', revision: row.revision });
      expect(updated).toStrictEqual({ ...row, name: 'After', revision: 1 });
      const page = await service.getPage({ name: 'After', first: 0, rows: 10 });
      expect(page.data).toStrictEqual([updated]);
      expect(await service.delete(row._id, updated.revision)).toStrictEqual(updated);
    }
  });

  it('does not detach a tag when an older tab tries to rename or remove it', async () => {
    const tag = new Types.ObjectId();
    await db.collection('tags').insertOne({ _id: tag, name: 'Legacy' });
    await db.collection('flyers').insertOne({ tags: [tag] });
    const path = 'tag/' + tag;
    await send('PUT', path, { name: 'New', revision: 0 });
    await send('PUT', path, { name: 'Stale', revision: 0 }, 409);
    await send('DELETE', path, { revision: 0 }, 409);
    expect(await db.collection('flyers').countDocuments({ tags: tag })).toBe(1);
    expect(await db.collection('tags').findOne({ _id: tag })).toMatchObject({ name: 'New', revision: 1 });
  });

  it('maps a real duplicate index error without exposing database internals', async () => {
    await db.model('Distributor').init();
    const data = { name: 'Conflict test' };
    const created = await send('POST', 'distributor', data);
    const error = await send('POST', 'distributor', data, 409);
    expect(error).toEqual({ statusCode: 409, code: 'DUPLICATE_KEY', message: expect.any(String) });
    expect(JSON.stringify(error)).not.toMatch(/E11000|Conflict test|distributors/);
    await send('DELETE', 'distributor/' + created.data._id, { revision: 0 });
  });

  it.each(['distributor', 'tag', 'film-group', 'user'])('restricts DELETE /%s to admins', async (path) => {
    await send('DELETE', path + '/' + admin, undefined, 403, true);
  });

  it('uses actual references rather than cached totals and rejects stale distributor IDs', async () => {
    const brand = new Types.ObjectId();
    const movie = new Types.ObjectId();
    const premiere = new Types.ObjectId();
    await db.collection('distributors').insertOne({ _id: brand, name: 'Used', releasesCount: 0 });
    await db.collection('films').insertOne({ _id: movie, ...film });
    await db.collection('releases').insertOne({ _id: premiere, ...release, film: movie, distributors: [brand] });
    const path = 'distributor/' + brand;
    expect((await send('DELETE', path, { revision: 0 }, 409)).message).toContain('przypisany do premier');
    expect(await db.collection('releases').countDocuments({ distributors: brand })).toBe(1);
    expect(await db.collection('distributors').countDocuments({ _id: brand })).toBe(1);
    await send('PUT', 'release/' + premiere, { revision: 0, distributors: [] });
    await db.collection('distributors').updateOne({ _id: brand }, { $set: { releasesCount: 999 } });
    await send('DELETE', path, { revision: 0 });
    await send('DELETE', path, { revision: 0 }, 404);
    const stale = { ...release, distributors: [brand] };
    await send('POST', 'release', { ...stale, film: movie }, 409);
    await send('PUT', 'release/' + premiere, { revision: 1, distributors: [brand] }, 409);
    await send('POST', 'film', { ...film, title: 'Invalid', releases: [release, stale] }, 409);
    await send('PUT', 'film/' + movie, { revision: 1, title: 'Invalid', releases: [{ ...stale, _id: premiere }] }, 409);
    expect(await db.collection('films').countDocuments({ title: 'Invalid' })).toBe(0);
    expect(await db.collection('releases').findOne({ _id: premiere })).toMatchObject({ distributors: [] });
  });

  it('detaches the tag from every flyer and preserves other tags, releases and statuses', async () => {
    const remove = new Types.ObjectId(),
      keep = new Types.ObjectId(),
      premiere = new Types.ObjectId();
    const ids = [new Types.ObjectId(), new Types.ObjectId()];
    await db.collection('tags').insertMany([
      { _id: remove, name: 'Remove' },
      { _id: keep, name: 'Keep' },
    ]);
    await db
      .collection('flyers')
      .insertMany(
        ids.map((_id) => ({ _id, tags: [remove, keep, remove], releases: [premiere], sortName: 'Original' }))
      );
    await db.collection('userflyers').insertOne({ user: admin, flyer: ids[0], status: 1 });
    await send('DELETE', 'tag/' + remove, { revision: 0 });
    for (const _id of ids) {
      expect(await db.collection('flyers').findOne({ _id })).toMatchObject({
        tags: [keep],
        releases: [premiere],
        sortName: 'Original',
      });
    }
    expect(await db.collection('userflyers').countDocuments({ flyer: ids[0] })).toBe(1);
    await send('PUT', 'flyer/' + ids[0], { revision: 1, tags: [keep, remove] }, 409);
    await send('POST', 'flyer', { kind: 1, images: [], tags: [remove], releases: [premiere] }, 409);
    expect(await db.collection('flyers').countDocuments({ tags: remove })).toBe(0);
  });

  it('keeps films and their releases, removing only the deleted group', async () => {
    const remove = new Types.ObjectId(),
      keep = new Types.ObjectId();
    const movies = [new Types.ObjectId(), new Types.ObjectId()];
    await db.collection('filmgroups').insertMany([
      { _id: remove, name: 'Deleted' },
      { _id: keep, name: 'Other' },
    ]);
    await db
      .collection('films')
      .insertMany([...movies.map((_id) => ({ _id, ...film, group: remove })), { ...film, group: keep }]);
    await db.collection('releases').insertOne({ ...release, film: movies[0] });
    await send('DELETE', 'film-group/' + remove, { revision: 0 });
    expect(await db.collection('films').countDocuments({ _id: { $in: movies }, group: { $exists: false } })).toBe(2);
    expect(await db.collection('films').countDocuments({ group: keep })).toBe(1);
    expect(await db.collection('releases').countDocuments({ film: movies[0] })).toBe(1);
    await send('PUT', 'film/' + movies[0], { revision: 1, group: remove }, 409);
    await send('POST', 'film', { ...film, group: remove }, 409);
  });

  it('cleans only the deleted account and rejects delayed status and session inserts', async () => {
    const other = new Types.ObjectId(),
      flyer = new Types.ObjectId();
    const users = [admin, owner, other];
    await db.collection('users').insertMany(
      users.map((_id) => ({
        _id,
        name: String(_id),
        email: String(_id) + '@example.test',
        password: 'private',
        role: 'user',
        isActive: true,
      }))
    );
    const account = await app.get(UserService).findForLogin(String(owner) + '@example.test');
    ok(account);
    const sessions = app.get(SessionService);
    await sessions.create(account);
    await sessions.create(account);
    await db.collection('sessions').insertOne({ user: other, tokenHash: 'another' });
    await db.collection('flyers').insertOne({ _id: flyer, sortName: 'Test', sortDate: '2000-01-01' });
    await db.collection('userflyers').insertMany(users.map((user) => ({ user, flyer, status: 1 })));
    await db.collection('useroffers').insertMany([
      { userTrade: owner, userWant: other },
      { userTrade: admin, userWant: String(owner) },
      { userTrade: admin, userWant: other },
    ]);
    const result = await send('DELETE', 'user/' + owner);
    expect(result.data).not.toHaveProperty('password');
    expect(await db.collection('users').countDocuments({ _id: owner })).toBe(0);
    expect(await db.collection('sessions').distinct('user')).toEqual([other]);
    expect(await db.collection('userflyers').countDocuments({ user: owner })).toBe(0);
    expect(await db.collection('userflyers').countDocuments({ flyer })).toBe(2);
    expect(await db.collection('useroffers').find().toArray()).toMatchObject([{ userTrade: admin, userWant: other }]);
    await expect(sessions.create(account)).rejects.toBeInstanceOf(UnauthorizedException);
    await send('POST', 'user-flyer', { flyer, status: 1 }, 401, true);
    await send('POST', 'unmarked-flyers', {}, 401, true);
    expect(await db.collection('userflyers').countDocuments({ user: owner })).toBe(0);
    await send('DELETE', 'user/' + owner, undefined, 404);
  });

  it('serializes a user deletion with a concurrent status upsert', async () => {
    const user = new Types.ObjectId(),
      flyer = new Types.ObjectId();
    await db.collection('users').insertOne({ _id: user, name: 'Race', email: 'race@example.test', isActive: true });
    await db.collection('flyers').insertOne({ _id: flyer, sortName: 'Test', sortDate: '2000-01-01' });
    await Promise.all([
      app.get(UserFlyerService).create({ user: String(user), flyer: String(flyer), status: 1 }),
      app.get(UserService).delete(user),
    ]);
    expect(await db.collection('userflyers').countDocuments({ user })).toBe(0);
  });

  it('allows a retry after failure and rolls back detached tags in a transaction', async () => {
    const tag = new Types.ObjectId(),
      flyer = new Types.ObjectId();
    await db.collection('tags').insertOne({ _id: tag, name: 'Retry' });
    await db.collection('flyers').insertOne({ _id: flyer, tags: [tag] });
    const fail = jest
      .spyOn(db.model(Tag.name).collection, 'findOneAndDelete')
      .mockRejectedValueOnce(new Error('test failure'));
    try {
      await send('DELETE', 'tag/' + tag, { revision: 0 }, 500);
    } finally {
      fail.mockRestore();
    }
    expect(await db.collection('tags').countDocuments({ _id: tag })).toBe(1);
    if (await supportsTransactions(db))
      expect(await db.collection('flyers').countDocuments({ _id: flyer, tags: tag })).toBe(1);
    await send('DELETE', 'tag/' + tag, { revision: 0 });
    expect(await db.collection('flyers').countDocuments({ _id: flyer, tags: tag })).toBe(0);
  });
});
