import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { type Connection, Types } from 'mongoose';

import type {
  AdminFlyerSizeDto,
  FlyerSizeDto,
  DistributorDto,
  FilmDto,
  FilmWithReleasesDto,
  StoredFlyerDto,
  StoredReleaseDto,
  UserDto,
  UserFlyerDto,
} from '@kinowki/shared';

import { integration, testMongoUrl } from '../../test/mongo';
import { DistributorStatsService } from '../distributor/distributor-stats.service';
import { DistributorModule } from '../distributor/distributor.module';
import { FilmModule } from '../film/film.module';
import { FlyerModule } from '../flyer/flyer.module';
import { ApiHttpModule } from '../http/api-http.module';
import { seedFlyerSizes } from '../migrations/versions/003-flyer-sizes';
import { createFilmwebIndex } from '../migrations/versions/005-filmweb-index';
import { ReleaseModule } from '../release/release.module';
import { UnmarkedFlyersModule } from '../unmarked-flyers/unmarked-flyers.module';
import { UserFlyerModule } from '../user-flyer/user-flyer.module';
import { UserFlyer } from '../user-flyer/user-flyer.schema';
import { UserModule } from '../user/user.module';
import { supportsTransactions } from '../utils/mongo-database';
import { FlyerMetadataService } from './flyer-metadata.service';

integration('Catalogue writes (MongoDB)', () => {
  let app: INestApplication;
  let db: Connection;
  let sizes: FlyerSizeDto[];
  function sizeId(width: number, height: number) {
    const size = sizes.find((row) => row.width === width && row.height === height);
    if (!size) throw new Error('Missing fixture size ' + width + 'x' + height);
    return size._id;
  }
  const admin = new Types.ObjectId();
  const other = new Types.ObjectId();
  const film = { title: 'Alfa', originalTitle: 'Alpha', year: 2026, genres: [] };
  const first = { date: '2026-05-00', distributors: [], releaseType: 1 };
  const second = { ...first, date: '2026-06-11', note: 'DVD', releaseType: 3 };
  const input = { kind: 1, images: [], tags: [], note: 'ulotka' };
  const operations: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ApiHttpModule,
        ReleaseModule,
        FlyerModule,
        UserFlyerModule,
        MongooseModule.forRoot(testMongoUrl(), { dbName: 'edits_' + randomUUID(), monitorCommands: true }),
        FilmModule,
        DistributorModule,
        UserModule,
        UnmarkedFlyersModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use((req: { user?: Pick<UserDto, '_id' | 'role'> }, _res: unknown, next: () => void) => {
      req.user = { _id: String(admin), role: 'admin' };
      next();
    });
    await app.listen(0, '127.0.0.1');
    db = app.get<Connection>(getConnectionToken());
    await seedFlyerSizes.run(db);
    await createFilmwebIndex.run(db);
    sizes = await send<FlyerSizeDto[]>('GET', 'flyer-size');
    await db.collection('users').insertOne({ _id: admin, name: 'Admin', isActive: true });
    db.getClient().on('commandStarted', ({ commandName, command }) => {
      if (['find', 'aggregate', 'update', 'delete', 'findAndModify', 'distinct'].includes(commandName))
        operations.push(commandName + ' ' + command[commandName]);
    });
  }, 30000);
  afterAll(async () => {
    if (db?.readyState === 1) await db.dropDatabase();
    await app?.close();
  });

  async function send<T>(
    method: string,
    path: string,
    body?: object,
    status = method === 'POST' ? 201 : 200
  ): Promise<T> {
    const response = await fetch((await app.getUrl()) + '/' + path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (response.status !== status)
      throw new Error(method + ' ' + path + ' ' + response.status + ' ' + JSON.stringify(result));
    return result.data;
  }

  it('preserves an omitted city and clears it when given null', async () => {
    await send('PUT', 'user/me', { city: 'Poznań' });
    await send('PUT', 'user/me', { name: 'Admin' });
    expect(await send('GET', 'user/' + admin)).toMatchObject({ city: 'Poznań' });
    await send('PUT', 'user/me', { city: null });
    expect(await send('GET', 'user/' + admin)).toMatchObject({ city: null });
  });

  it('derives the letter on creation and rename even when a legacy client sends an incorrect letter', async () => {
    const saved = await send<FilmDto>('POST', 'film', { ...film, title: '  łowca  ', firstLetter: 'X' });
    expect(saved.firstLetter).toBe('Ł');
    const path = 'film/' + saved._id;
    expect(await send('PUT', path, { revision: 0, title: 'Été', firstLetter: 'Ł' })).toMatchObject({
      firstLetter: 'E',
    });
    await send('PUT', path, { revision: 1, title: '12' });
    expect(await send('GET', path)).toMatchObject({ firstLetter: '#' });
    expect(await send('GET', 'film?letter=%23')).toEqual(
      expect.arrayContaining([expect.objectContaining({ _id: saved._id })])
    );
  });

  async function createFilm() {
    const { _id } = await send<FilmDto>('POST', 'film', { ...film, releases: [first, second] });
    const rows = await db
      .collection('releases')
      .find({ film: new Types.ObjectId(_id) })
      .sort({ date: 1 })
      .toArray();
    expect(rows).toHaveLength(2);
    return { path: 'film/' + _id, id: _id, a: String(rows[0]._id), b: String(rows[1]._id) };
  }

  async function flyerCount(id: string) {
    return (await db.collection('films').findOne({ _id: new Types.ObjectId(id) }))?.flyerCount;
  }

  async function releaseCount(id: string) {
    return (await db.collection('releases').findOne({ _id: new Types.ObjectId(id) }))?.flyerCount;
  }

  it('updates releases and both films when a flyer changes releases and filters future premieres without scans', async () => {
    const source = await createFilm();
    const target = await createFilm();
    const upcoming = await send<StoredReleaseDto>('POST', 'release', { ...first, date: '2999-05-01', film: target.id });
    const filtered = async () => (await send<FilmWithReleasesDto[]>('GET', 'film?withFlyers=1')).map((row) => row._id);
    expect(await flyerCount(source.id)).toBe(0);
    expect(await releaseCount(source.a)).toBe(0);
    expect(await releaseCount(upcoming._id)).toBe(0);
    const flyer = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [source.a] });
    expect(await filtered()).toContain(source.id);
    expect(await flyerCount(source.id)).toBe(1);
    expect(await releaseCount(source.a)).toBe(1);
    operations.length = 0;
    await send('PUT', 'flyer/' + flyer._id, { revision: 0, images: [{ original: 'scan.jpg' }] });
    expect(operations).not.toContain('update films');
    expect(operations).not.toContain('update releases');
    await send('PUT', 'flyer/' + flyer._id, { revision: 1, releases: [upcoming._id], images: [] });
    expect(await flyerCount(source.id)).toBe(0);
    expect(await flyerCount(target.id)).toBe(1);
    expect(await releaseCount(source.a)).toBe(0);
    expect(await releaseCount(upcoming._id)).toBe(1);
    const ids = await filtered();
    expect(ids).not.toContain(source.id);
    expect(ids).toContain(target.id);
    await send('DELETE', 'flyer/' + flyer._id, { revision: 2 });
    expect(await flyerCount(target.id)).toBe(0);
    expect(await releaseCount(upcoming._id)).toBe(0);
    expect(await filtered()).not.toContain(target.id);
  });

  it('keeps the first edit when another tab saves an outdated film or deletes its releases', async () => {
    const { path, a, b, id } = await createFilm();
    const list = await send<FilmWithReleasesDto[]>('GET', 'film?title=Alfa');
    const stale = list.find((item) => item._id === id);
    expect(stale?.revision).toBe(0);
    const saved = await send<FilmDto>('PUT', path, { revision: 0, title: 'Beta' });
    expect(saved.revision).toBe(1);
    await send(
      'PUT',
      path,
      { revision: stale?.revision, ...film, releases: [{ ...first, _id: a, date: '2026-09-10' }] },
      409
    );
    await send('DELETE', path, { revision: 0, releaseIds: [a, b] }, 409);
    expect(await send('GET', path)).toMatchObject({ title: 'Beta', revision: 1 });
    expect(await send('GET', 'release/' + a)).toMatchObject({ date: first.date });
    await send('PUT', path, { revision: 1, releases: [{ ...first, _id: a, date: '2026-09-10' }] });
    await send('DELETE', 'release/' + a, { revision: 0 }, 409);
    await send('PUT', 'release/' + a, { revision: 1, date: '2026-09-11' });
    await send('PUT', path, { revision: 2, year: 2000 }, 409);
    const listing = await send<FilmWithReleasesDto[]>('GET', 'film?title=Beta');
    expect(listing.find((item) => item._id === id)).toMatchObject({
      revision: 3,
      releases: expect.arrayContaining([expect.objectContaining({ _id: a, revision: 2 })]),
    });
  });

  it('rejects concurrent and stale flyer changes including stale deletion, even on legacy documents', async () => {
    const { a } = await createFilm();
    const { _id } = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [a] });
    const path = 'flyer/' + _id;
    await db.collection('flyers').updateOne({ _id: new Types.ObjectId(_id) }, { $unset: { revision: 1 } });
    expect(await send('GET', path)).toMatchObject({ revision: 0 });
    const base = await app.getUrl();
    const results = await Promise.all(
      ['A', 'B'].map((note) =>
        fetch(base + '/' + path, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ revision: 0, note }),
        })
      )
    );
    expect(results.map((response) => response.status).sort()).toEqual([200, 409]);
    await send('DELETE', path, { revision: 0 }, 409);
    expect(await send('GET', path)).toMatchObject({ revision: 1, note: results[0].ok ? 'A' : 'B' });
  });

  it('records only the first real scan, even after edits, scan removal and re-upload', async () => {
    const { a } = await createFilm();
    const images = [{ original: 'blank' }, { original: 'back.jpg' }];
    const data = { ...input, releases: [a], images };
    const flyers = db.collection('flyers');
    const read = (_id: string) => flyers.findOne({ _id: new Types.ObjectId(_id) });
    await send('POST', 'flyer', { ...data, firstScanAt: '2021-01-01' }, 400);
    const scanned = await send<StoredFlyerDto>('POST', 'flyer', data);
    expect(await read(scanned._id)).toMatchObject({ firstScanAt: expect.any(Date) });

    const { _id } = await send<StoredFlyerDto>('POST', 'flyer', { ...data, images: [images[0]] });
    const path = 'flyer/' + _id;
    const createdAt = new Date('2001-01-01');
    await flyers.updateOne({ _id: new Types.ObjectId(_id) }, { $set: { createdAt } });
    await send('PUT', path, { revision: 0, firstScanAt: '2021-01-01' }, 400);
    await send('PUT', path, { revision: 1, images }, 409);
    expect(await read(_id)).not.toHaveProperty('firstScanAt');
    const before = Date.now();
    await send('PUT', path, { revision: 0, images });
    const firstScanAt = (await read(_id))?.firstScanAt;
    expect(firstScanAt).toBeInstanceOf(Date);
    expect(firstScanAt.getTime()).toBeGreaterThanOrEqual(before);
    await send('PUT', path, { revision: 1, images: [{ original: 'front.jpg' }, images[1]], note: 'new' });
    await send('PUT', path, { revision: 2, images: [] });
    expect(await read(_id)).toMatchObject({ firstScanAt, createdAt });
    await send('PUT', path, { revision: 3, images });
    expect(await read(_id)).toMatchObject({ firstScanAt, createdAt });
  });

  it('validates Filmweb IDs, enforces uniqueness and allows clearing them', async () => {
    const data = { ...film, filmweb: 10061886 };
    await send('POST', 'film', { ...film, filmweb: -1 }, 400);
    const saved = await send<FilmDto>('POST', 'film', data);
    const path = 'film/' + saved._id;
    expect(await send('GET', path)).toMatchObject(data);
    await send('POST', 'film', { ...data, title: 'Duplicate' }, 409);
    await send('PUT', path, { revision: 0, filmweb: null });
    expect(await send('GET', path)).toMatchObject({ filmweb: null });
    await send('POST', 'film', data);
  });

  it('preserves omitted fields and returns null for cleared fields in both editor and list responses', async () => {
    const { path, a, id } = await createFilm();
    const saved = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [a], size: sizeId(150, 210) });
    const flyerPath = 'flyer/' + saved._id;
    const status = await send<UserFlyerDto>('POST', 'user-flyer', { flyer: saved._id, status: 1, note: 'mine' });

    await send('PUT', path, { revision: 0, imdb: 321 });
    await send('PUT', path, { revision: 1, title: 'Gamma' });
    expect(await send('GET', path)).toMatchObject({ imdb: 321, firstLetter: 'G' });
    const renamed = await send<StoredFlyerDto>('GET', flyerPath);
    expect(renamed).toMatchObject({
      size: sizeId(150, 210),
      filterName: 'Gamma;Alpha;ulotka',
      sortName: 'Gamma [A5] [ulotka]',
    });
    const record = await db.collection('userflyers').findOne({ _id: new Types.ObjectId(status._id) });
    expect(record?.flyerName).toBe(renamed.sortDate + ' ' + renamed.sortName);

    expect(await send('PUT', path, { revision: 2, imdb: null, originalTitle: null })).toMatchObject({
      imdb: null,
      originalTitle: null,
    });
    await send('PUT', flyerPath, { revision: 2, size: null, note: null });
    await send('PUT', 'user-flyer/' + status._id, { note: null });
    expect(await send('GET', flyerPath)).toMatchObject({
      size: null,
      note: null,
      filterName: 'Gamma',
      sortName: 'Gamma',
    });
    expect(await send('GET', flyerPath + '/passport')).toMatchObject({ size: null, note: null });
    expect(await send('GET', 'flyer?filterName=Gamma')).toContainEqual(
      expect.objectContaining({ _id: saved._id, size: null, note: null })
    );
    expect(await send('GET', 'film?title=Gamma')).toContainEqual(
      expect.objectContaining({
        _id: id,
        imdb: null,
        originalTitle: null,
        releases: expect.arrayContaining([
          expect.objectContaining({
            _id: a,
            flyers: [expect.objectContaining({ _id: saved._id, userFlyer: expect.objectContaining({ note: null }) })],
          }),
        ]),
      })
    );
  });

  it('computes names on create and partial edits, ignoring legacy form values and syncing every owner', async () => {
    const { a, b } = await createFilm();
    const saved = await send<StoredFlyerDto>('POST', 'flyer', {
      ...input,
      releases: [b, a],
      filterName: 'ignored',
      sortName: 'ignored',
      sortDate: '2000-01-01',
    });
    expect(saved).toMatchObject({
      releases: [a, b],
      sortDate: first.date,
      sortName: 'Alfa | Alfa [ulotka]',
      filterName: 'Alfa;Alpha;Alfa;Alpha;DVD;ulotka',
    });
    const status = await send<UserFlyerDto>('POST', 'user-flyer', { flyer: saved._id, status: 1, flyerName: 'stale' });
    expect(status.flyerName).toBe('2026-05-00 Alfa | Alfa [ulotka]');
    const flyer = new Types.ObjectId(saved._id);
    await db
      .collection('userflyers')
      .insertOne({ user: other, flyer, status: 2, flyerName: status.flyerName, note: 'private' });
    const path = 'flyer/' + saved._id;
    expect(await send('PUT', path, { revision: 0, releases: [b, a] })).toMatchObject({ releases: [a, b] });
    const updated = await send<StoredFlyerDto>('PUT', path, { revision: 1, size: sizeId(150, 210), note: null });
    expect(updated.sortName).toBe('Alfa | Alfa [A5]');
    expect(await db.collection('userflyers').countDocuments({ flyer, flyerName: '2026-05-00 Alfa | Alfa [A5]' })).toBe(
      2
    );
    operations.length = 0;
    await send('PUT', path, {
      revision: 2,
      images: [],
      tags: [],
      releases: [a, b],
      size: sizeId(150, 210),
    });
    expect(operations).not.toContain('aggregate releases');
    expect(operations).not.toContain('update userflyers');
    await send('PUT', path, { revision: 3, releases: [String(new Types.ObjectId())] }, 409);
    expect(await send('GET', path)).toMatchObject({ releases: [a, b], revision: 3 });
  });

  it('plans mixed additions, edits and removals once, including flyers shared with another film', async () => {
    const { path, a, b, id } = await createFilm();
    const another = await send<FilmDto>('POST', 'film', { ...film, title: 'Beta', originalTitle: 'B' });
    const c = await send<StoredReleaseDto>('POST', 'release', { ...first, date: '2026-04-00', film: another._id });
    const releases = [b, a, c._id];
    const flyers = await Promise.all(
      Array.from({ length: 5 }, () => send<StoredFlyerDto>('POST', 'flyer', { ...input, releases }))
    );
    const flyerPath = 'flyer/' + flyers[0]._id;
    await send('POST', 'user-flyer', { flyer: flyers[0]._id, status: 0 });
    operations.length = 0;
    await send('PUT', path, {
      revision: 0,
      title: 'Nowy',
      originalTitle: 'New',
      deletedReleaseIds: [a],
      releases: [{ ...second, _id: b, date: '2026-03-00' }, first],
    });
    expect(operations.filter((op) => op === 'update flyers')).toHaveLength(1);
    expect(operations.filter((op) => op === 'update userflyers')).toHaveLength(1);
    // One metadata lookup and one count aggregation, regardless of the number of shared flyers.
    expect(operations.filter((op) => op === 'aggregate releases')).toHaveLength(2);
    expect(await flyerCount(id)).toBe(5);
    expect(await flyerCount(another._id)).toBe(5);
    expect(await releaseCount(b)).toBe(5);
    expect(await releaseCount(c._id)).toBe(5);
    expect(await db.collection('releases').countDocuments({ film: new Types.ObjectId(id) })).toBe(2);
    expect(await db.collection('releases').findOne({ _id: new Types.ObjectId(a) })).toBeNull();
    expect(await send('GET', flyerPath)).toMatchObject({
      releases: [b, c._id],
      filterName: 'Nowy;New;DVD;Beta;B;ulotka',
      sortDate: '2026-03-00',
      sortName: 'Nowy | Beta [wideo] [DVD] [ulotka]',
    });
    operations.length = 0;
    await send('PUT', path, { revision: 1, originalTitle: 'Edited' });
    expect(operations).not.toContain('update userflyers');
    expect(await send('GET', flyerPath)).toMatchObject({ filterName: 'Nowy;Edited;DVD;Beta;B;ulotka' });
    await send('PUT', 'release/' + c._id, { revision: 0, date: '2026-01-01', note: 'nowa' });
    expect(await send('GET', flyerPath)).toMatchObject({
      sortDate: '2026-01-01',
      sortName: 'Beta | Nowy [nowa] [ulotka]',
    });
    await send('DELETE', 'release/' + c._id, { revision: 1 });
    expect(await flyerCount(another._id)).toBe(0);
    expect(await flyerCount(id)).toBe(5);
    expect(await send('GET', flyerPath)).toMatchObject({ releases: [b], sortName: 'Nowy [wideo] [DVD] [ulotka]' });
    expect(await db.collection('userflyers').findOne({ flyer: new Types.ObjectId(flyers[0]._id) })).toMatchObject({
      flyerName: '2026-03-00 Nowy [wideo] [DVD] [ulotka]',
    });
  });

  it('does not orphan flyers, change another film or infer a delete from an omitted release', async () => {
    const { path, a, b } = await createFilm();
    const foreign = await createFilm();
    const flyer = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [a, b] });
    await send('PUT', path, { revision: 0, title: 'Wrong', deletedReleaseIds: [a, b] }, 409);
    await send('DELETE', path, { revision: 0, releaseIds: [a, b] }, 409);
    await send('PUT', path, { revision: 0, deletedReleaseIds: [foreign.a] }, 409);
    await send('PUT', path, { revision: 0, releases: [{ _id: foreign.a, ...first }] }, 409);
    await send('PUT', path, { revision: 0, releases: [{ _id: a, ...first }], deletedReleaseIds: [a] }, 400);
    expect(await send('GET', path)).toMatchObject({ title: 'Alfa' });
    await send('PUT', path, { revision: 0, releases: [], year: 2025 });
    expect(await send('GET', 'release/' + a)).toMatchObject({ date: first.date });
    await send('PUT', path, { revision: 1, deletedReleaseIds: [a] });
    await send('DELETE', 'release/' + b, { revision: 0 }, 409);
    expect(await send('GET', 'flyer/' + flyer._id)).toMatchObject({
      releases: [b],
      sortName: 'Alfa [wideo] [DVD] [ulotka]',
    });
  });

  it('only deletes confirmed releases with a film and retains shared flyers and statuses', async () => {
    const { path, a, b } = await createFilm();
    const keep = await createFilm();
    const saved = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [a, keep.b] });
    await send('POST', 'user-flyer', { flyer: saved._id, status: 1 });
    await send('DELETE', path, { revision: 0, releaseIds: [a] }, 409);
    await send('DELETE', path, { revision: 0, releaseIds: [a, b] });
    await send('GET', path, undefined, 404);
    await send('GET', 'release/' + b, undefined, 404);
    expect(await send('GET', 'flyer/' + saved._id)).toMatchObject({ releases: [keep.b], sortDate: second.date });
    expect(await db.collection('userflyers').findOne({ flyer: new Types.ObjectId(saved._id) })).toMatchObject({
      status: 1,
      flyerName: '2026-06-11 Alfa [wideo] [DVD] [ulotka]',
    });
  });

  it('supports moving a release to another film and ignores irrelevant changes', async () => {
    const { path, a, id } = await createFilm();
    const target = await createFilm();
    const selected = await distributor('Selected');
    await send('PUT', target.path, { revision: 0, title: 'Beta' });
    const saved = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [a] });
    operations.length = 0;
    await send('PUT', path, {
      revision: 0,
      year: 2025,
      releases: [{ ...first, _id: a, distributors: [selected._id] }],
    });
    expect(operations).not.toContain('find flyers');
    operations.length = 0;
    await send('PUT', path, {
      revision: 1,
      year: 2025,
      releases: [{ ...first, _id: a, distributors: [selected._id] }],
    });
    expect(operations).not.toContain('update releases');
    expect(operations).not.toContain('update films');
    await send('PUT', 'release/' + a, { revision: 1, film: target.id });
    expect(await flyerCount(id)).toBe(0);
    expect(await flyerCount(target.id)).toBe(1);
    expect(await send('GET', 'flyer/' + saved._id)).toMatchObject({ sortName: 'Beta [ulotka]' });
    for (const affected of [path, target.path]) {
      await send('PUT', affected, { revision: 1, title: 'Stale' }, 409);
    }
    await send('PUT', 'flyer/' + saved._id, { revision: saved.revision, note: 'Stale' }, 409);
  });

  it('rolls back both parent edits and computed fields after a write failure on a replica set', async () => {
    if (!(await supportsTransactions(db))) return;
    const { path, a } = await createFilm();
    const saved = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [a] });
    const fail = jest
      .spyOn(app.get(FlyerMetadataService), 'syncNames')
      .mockRejectedValueOnce(new Error('test failure'));
    try {
      await send('PUT', path, { revision: 0, title: 'Rollback', releases: [{ ...second, _id: a }] }, 500);
      expect(fail).toHaveBeenCalled();
    } finally {
      fail.mockRestore();
    }
    expect(await send('GET', path)).toMatchObject({ title: 'Alfa' });
    expect(await send('GET', 'release/' + a)).toMatchObject({ date: first.date });
    expect(await send('GET', 'flyer/' + saved._id)).toMatchObject({ sortName: 'Alfa [ulotka]', sortDate: first.date });
  });

  it('deletes only the selected flyer and its owners’ statuses, rolling back failures on replica sets', async () => {
    const { a } = await createFilm();
    const saved = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [a] });
    const path = 'flyer/' + saved._id;
    const flyer = new Types.ObjectId(saved._id);
    const statuses = db.collection('userflyers');
    await send('POST', 'user-flyer', { flyer: saved._id, status: 1 });
    await statuses.insertOne({ user: other, flyer, status: 2 });
    const before = await statuses.countDocuments();
    if (await supportsTransactions(db)) {
      const fail = jest
        .spyOn(db.model(UserFlyer.name).collection, 'deleteMany')
        .mockRejectedValueOnce(new Error('test failure'));
      try {
        await send('DELETE', path, { revision: 0 }, 500);
        expect(fail).toHaveBeenCalled();
      } finally {
        fail.mockRestore();
      }
      expect(await send('GET', path)).toMatchObject({ _id: saved._id });
      expect(await statuses.countDocuments({ flyer })).toBe(2);
      expect(await releaseCount(a)).toBe(1);
    }
    operations.length = 0;
    await send('DELETE', path, { revision: 0 });
    expect(operations).toEqual([
      'findAndModify flyers',
      'delete userflyers',
      'aggregate releases',
      'update releases',
      'aggregate releases',
      'update films',
    ]);
    expect(await releaseCount(a)).toBe(0);
    expect(await statuses.countDocuments({ flyer })).toBe(0);
    expect(await statuses.countDocuments()).toBe(before - 2);
    await send('GET', path, undefined, 404);
    await send('POST', 'user-flyer', { flyer: saved._id, status: 1 }, 404);
  });

  it('uses server names when marking missing flyers and preserves current statuses', async () => {
    const { a } = await createFilm();
    const saved = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [a] });
    operations.length = 0;
    await send('POST', 'unmarked-flyers', {}, 200);
    expect(operations).not.toContain('update users');
    expect(operations).not.toContain('findAndModify users');
    const wanted = await db.collection('userflyers').countDocuments({ user: admin, status: 2 });
    expect(await send('GET', 'user')).toMatchObject([{ _id: String(admin), wantTotal: wanted }]);
    expect(await db.collection('userflyers').findOne({ flyer: new Types.ObjectId(saved._id) })).toMatchObject({
      status: 2,
      flyerName: '2026-05-00 Alfa [ulotka]',
    });
    expect(await send('POST', 'unmarked-flyers', {}, 200)).toBe(0);
  });

  const distributor = (name: string) => send<DistributorDto>('POST', 'distributor', { name });
  const readStats = (id: string) => send<DistributorDto>('GET', 'distributor/' + id);

  it('persists distributor logos, preserves them on rename and clears them explicitly with revision checks', async () => {
    const created = await send<DistributorDto>('POST', 'distributor', { name: 'Logo', logo: 'logo.png' });
    const path = 'distributor/' + created._id;
    expect(created.logo).toBe('logo.png');
    expect(await send('PUT', path, { name: 'Renamed', revision: 0 })).toMatchObject({ logo: 'logo.png' });
    await send('PUT', path, { name: 'Renamed', logo: '../bad.png', revision: 1 }, 400);
    await send('PUT', path, { name: 'Renamed', logo: 'new.ico', revision: 1 });
    await send('PUT', path, { name: 'Stale', logo: null, revision: 1 }, 409);
    expect(await send('GET', 'distributor?name=Renamed')).toMatchObject([{ logo: 'new.ico', revision: 2 }]);
    await send('PUT', path, { name: 'Renamed', logo: null, revision: 2 });
    expect(await readStats(created._id)).toMatchObject({ logo: null, revision: 3 });
  });

  it('updates both distributors in a batch and clears the last release on film deletion', async () => {
    const a = await distributor('Alpha');
    const b = await distributor('Beta');
    expect(a).toMatchObject({ releasesCount: 0, firstYear: null, lastYear: null, flyerProbability: 0 });
    await send('PUT', 'distributor/' + a._id, { revision: 0, releasesCount: 10 }, 400);
    const old = { ...first, date: '2001-02-00', distributors: [a._id, b._id] };
    const future = { ...first, date: '2999-01-01', distributors: [a._id] };
    operations.length = 0;
    const saved = await send<FilmDto>('POST', 'film', { ...film, releases: [old, future] });
    expect(operations.filter((op) => op === 'aggregate releases')).toHaveLength(1);
    expect(operations.filter((op) => op === 'update distributors')).toHaveLength(1);
    expect(await readStats(a._id)).toMatchObject({
      releasesCount: 2,
      pastReleasesCount: 1,
      firstYear: 2001,
      lastYear: 2999,
    });
    const rows = await db
      .collection('releases')
      .find({ film: new Types.ObjectId(saved._id) })
      .sort({ date: 1 })
      .toArray();
    const [one, two] = rows.map((row) => String(row._id));
    const path = 'film/' + saved._id;
    operations.length = 0;
    await send('PUT', path, {
      revision: 0,
      title: 'New name',
      releases: [{ ...old, _id: one, distributors: [b._id, a._id], note: 'New note' }],
    });
    expect(operations).not.toContain('update distributors');
    operations.length = 0;
    await send('PUT', path, {
      revision: 1,
      deletedReleaseIds: [two],
      releases: [
        { ...old, _id: one, distributors: [b._id] },
        { ...future, date: '2003-04-04' },
      ],
    });
    expect(operations.filter((op) => op === 'aggregate releases')).toHaveLength(1);
    expect(operations.filter((op) => op === 'update distributors')).toHaveLength(1);
    expect(await readStats(a._id)).toMatchObject({
      releasesCount: 1,
      pastReleasesCount: 1,
      firstYear: 2003,
      lastYear: 2003,
    });
    expect(await readStats(b._id)).toMatchObject({ releasesCount: 1, firstYear: 2001 });
    const releaseIds = (await db.collection('releases').distinct('_id', { film: new Types.ObjectId(saved._id) })).map(
      String
    );
    await send('DELETE', path, { revision: 2, releaseIds });
    for (const id of [a._id, b._id])
      expect(await readStats(id)).toMatchObject({ releasesCount: 0, firstYear: null, lastYear: null });
  });

  it('tracks shared flyers, membership changes and standalone release edits without counting a release twice', async () => {
    const a = await distributor('Gamma');
    const b = await distributor('Delta');
    const { _id } = await send<FilmDto>('POST', 'film', film);
    const create = (date: string, distributors: string[]) =>
      send<StoredReleaseDto>('POST', 'release', { ...first, film: _id, date, distributors });
    const one = await create('2000-01-02', [a._id]);
    const two = await create('2000-01-03', [b._id]);
    const shared = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [one._id, two._id] });
    const single = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [one._id] });
    expect(await readStats(a._id)).toMatchObject({ pastReleasesWithFlyersCount: 1, flyerProbability: 100 });
    operations.length = 0;
    await send('PUT', 'flyer/' + shared._id, { revision: 0, note: 'Edited', releases: [two._id, one._id] });
    expect(operations).not.toContain('find releases');
    expect(operations).not.toContain('update films');
    expect(operations).not.toContain('update distributors');
    await send('PUT', 'flyer/' + shared._id, { revision: 1, releases: [one._id] });
    expect(await readStats(b._id)).toMatchObject({ pastReleasesWithFlyersCount: 0, flyerProbability: 0 });
    await send('PUT', 'flyer/' + shared._id, { revision: 2, releases: [two._id] });
    expect(await readStats(b._id)).toMatchObject({ pastReleasesWithFlyersCount: 1, flyerProbability: 100 });
    await send('DELETE', 'flyer/' + single._id, { revision: 0 });
    expect(await readStats(a._id)).toMatchObject({ pastReleasesWithFlyersCount: 0, flyerProbability: 0 });
    await send('PUT', 'release/' + two._id, { revision: 0, distributors: [a._id] });
    expect(await readStats(b._id)).toMatchObject({ releasesCount: 0, firstYear: null, lastYear: null });
    expect(await readStats(a._id)).toMatchObject({
      releasesCount: 2,
      pastReleasesWithFlyersPercent: 50,
      flyerProbability: 50,
    });
    await send('PUT', 'release/' + two._id, { revision: 1, date: '2999-02-01' });
    expect(await readStats(a._id)).toMatchObject({
      pastReleasesCount: 1,
      pastReleasesWithFlyersCount: 0,
      flyerProbability: 0,
    });
    await send('DELETE', 'release/' + one._id, { revision: 0 });
    expect(await readStats(a._id)).toMatchObject({
      releasesCount: 1,
      pastReleasesCount: 0,
      firstYear: 2999,
      lastYear: 2999,
    });
  });

  it('rolls back catalogue writes when the statistics update fails on a replica set', async () => {
    if (!(await supportsTransactions(db))) return;
    const a = await distributor('Rollback');
    const { _id } = await send<FilmDto>('POST', 'film', film);
    const fail = jest
      .spyOn(app.get(DistributorStatsService), 'refresh')
      .mockRejectedValueOnce(new Error('test failure'));
    try {
      await send('POST', 'release', { ...first, film: _id, distributors: [a._id] }, 500);
    } finally {
      fail.mockRestore();
    }
    expect(await db.collection('releases').countDocuments({ film: new Types.ObjectId(_id) })).toBe(0);
    expect(await readStats(a._id)).toMatchObject({ releasesCount: 0 });
  });

  it('normalizes and protects the size dictionary, updates related names and never recycles deleted IDs', async () => {
    const { a } = await createFilm();
    const create = (size: string) => send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [a], size });
    const dictionary = () => send<FlyerSizeDto[]>('GET', 'flyer-size');
    expect(await dictionary()).toHaveLength(95);
    const size = await send<FlyerSizeDto>('POST', 'flyer-size', { width: 149, height: 66 });
    const path = 'flyer-size/' + size._id;
    const dimensions = { width: 65, height: 150 };
    expect(size).toEqual({
      _id: expect.stringMatching(/^[a-f0-9]{24}$/),
      isDefault: false,
      ...dimensions,
      revision: 0,
    });
    expect(await dictionary()).toContainEqual(size);
    await send('POST', 'flyer-size', { width: 150, height: 64 }, 409);
    await send('POST', 'flyer-size', { width: 0, height: 20 }, 400);
    await send('POST', 'flyer-size', { width: 66, height: 90, name: 'A6' }, 409);
    await send('PUT', 'flyer-size/' + sizeId(105, 150), { ...dimensions, revision: 0 }, 409);
    await send('DELETE', 'flyer-size/' + sizeId(105, 150), { revision: 0 }, 409);
    await send('DELETE', 'flyer-size/invalid', { revision: 0 }, 400);
    await send('POST', 'flyer', { ...input, releases: [a], size: 500 }, 400);
    await send('POST', 'flyer-size', { ...dimensions, isDefault: true }, 400);
    const flyer = await create(size._id);
    expect(await db.collection('flyers').findOne({ _id: new Types.ObjectId(flyer._id) })).toMatchObject({
      size: new Types.ObjectId(size._id),
    });
    expect(flyer.sortName).toBe('Alfa [6.5×15 cm] [ulotka]');
    const status = await send<UserFlyerDto>('POST', 'user-flyer', { flyer: flyer._id, status: 1 });
    await send('DELETE', path, { revision: 0 }, 409);
    expect(await send<AdminFlyerSizeDto[]>('GET', 'flyer-size/admin')).toContainEqual({ ...size, count: 1 });
    const renamed = { width: 65, height: 155, name: 'Zakładka', revision: 0 };
    await send('PUT', path, renamed);
    await send('PUT', path, renamed, 409);
    expect(await send('GET', 'flyer/' + flyer._id)).toMatchObject({
      size: size._id,
      revision: 1,
      sortName: 'Alfa [Zakładka] [ulotka]',
    });
    expect(await db.collection('userflyers').findOne({ _id: new Types.ObjectId(status._id) })).toMatchObject({
      flyerName: first.date + ' Alfa [Zakładka] [ulotka]',
    });
    expect(await send('GET', 'flyer?flyerSize=larger')).toContainEqual(expect.objectContaining({ _id: flyer._id }));
    expect(await send('GET', 'flyer?flyerSize=smaller')).not.toContainEqual(
      expect.objectContaining({ _id: flyer._id })
    );
    await send('PUT', 'flyer/' + flyer._id, { revision: 1, size: null });
    await send('DELETE', path, { revision: 0 }, 409);
    await send('DELETE', path, { revision: 1 });
    expect(await dictionary()).not.toContainEqual(expect.objectContaining({ _id: size._id }));
    await send('POST', 'flyer', { ...input, releases: [a], size: size._id }, 409);
    await send('PUT', 'flyer/' + flyer._id, { revision: 2, size: size._id }, 409);
    const next = await send<FlyerSizeDto>('POST', 'flyer-size', dimensions);
    expect(next._id).not.toBe(size._id);
  });

  it('rolls back a size edit and all computed names if status synchronization fails on a replica set', async () => {
    if (!(await supportsTransactions(db))) return;
    const { a } = await createFilm();
    const size = await send<FlyerSizeDto>('POST', 'flyer-size', { width: 35, height: 185 });
    const saved = await send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [a], size: size._id });
    const fail = jest
      .spyOn(app.get(FlyerMetadataService), 'syncNames')
      .mockRejectedValueOnce(new Error('test failure'));
    try {
      await send('PUT', 'flyer-size/' + size._id, { width: 35, height: 195, revision: 0 }, 500);
      expect(fail).toHaveBeenCalled();
    } finally {
      fail.mockRestore();
    }
    expect(await send('GET', 'flyer-size')).toContainEqual(size);
    expect(await send('GET', 'flyer/' + saved._id)).toMatchObject({ sortName: saved.sortName, revision: 0 });
  });

  it('orders a release by dimensions, reuses the dictionary and refreshes the order on edit', async () => {
    const title = 'SizeOrder';
    await send('POST', 'film', { ...film, title, releases: [first] });
    const read = async () => {
      const [movie] = await send<FilmWithReleasesDto[]>('GET', 'film?title=' + title);
      return movie.releases[0];
    };
    const release = await read();
    const custom = await send<FlyerSizeDto>('POST', 'flyer-size', { width: 80, height: 150, name: 'Test' });
    const add = (size: string | null) =>
      send<StoredFlyerDto>('POST', 'flyer', { ...input, releases: [release._id], size });
    const wide = await add(sizeId(105, 150));
    const narrow = await add(sizeId(50, 150));
    const long = await add(sizeId(40, 200));
    const other = await add(custom._id);
    const missing = await add(null);
    expect(wide.sortName).toBe('SizeOrder [ulotka]');
    const order = async () => (await read()).flyers.map((flyer) => flyer._id);
    const expected = [narrow._id, other._id, wide._id, long._id, missing._id];
    operations.length = 0;
    expect(await order()).toEqual(expected);
    expect(await order()).toEqual(expected);
    expect(operations.filter((op) => op === 'find flyersizes')).toHaveLength(1);
    await send('PUT', 'flyer-size/' + custom._id, { width: 80, height: 220, revision: 0 });
    expect(await order()).toEqual([narrow._id, wide._id, long._id, other._id, missing._id]);
  });

  it('filters both results and totals by normalized dimensions, exact ID and missing size', async () => {
    const { a } = await createFilm();
    const note = 'sizefilters';
    const smaller = [sizeId(50, 150), sizeId(75, 150)];
    const larger = [sizeId(150, 150), sizeId(40, 200)];
    const baseId = sizeId(105, 150);
    for (const size of [...smaller, baseId, ...larger, null, undefined]) {
      await send('POST', 'flyer', { ...input, releases: [a], note, size });
    }
    const base = (await app.getUrl()) + '/flyer?filterName=' + note + '&flyerSize=';
    for (const [filter, expected] of [
      ['smaller', smaller],
      ['larger', larger],
      ['a6', [baseId]],
      [smaller[0], [smaller[0]]],
      ['unknown', [null, undefined]],
    ] as const) {
      const result = await (await fetch(base + filter)).json();
      expect(result.totalRecords).toBe(expected.length);
      expect(result.data.map((item: StoredFlyerDto) => item.size)).toEqual(expect.arrayContaining([...expected]));
    }
    const page = await (await fetch(base + 'smaller&rows=1')).json();
    expect(page.totalRecords).toBe(2);
    expect(page.data).toHaveLength(1);
    await send('GET', 'flyer?flyerSize=500', undefined, 400);
    await send('GET', 'flyer?flyerSize=other', undefined, 400);
  });
});
