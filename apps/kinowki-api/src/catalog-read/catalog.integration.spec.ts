import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { type Connection, Types } from 'mongoose';

import {
  collectionPageSize,
  type ApiResponseDto,
  type CollectionFlyerDto,
  type CatalogIssueDto,
  type FlyerDto,
  type FlyerPassportDto,
  FlyerOrientation,
  type FilmGroupDetailsDto,
  type FilmEditDto,
  type LargeFlyerDto,
  type GalleryFlyerDto,
  type ExchangeFlyerDto,
  type SavedFlyerStatusDto,
  type FilmWithReleasesDto,
  type PageResponseDto,
  type ReleaseOptionDto,
  type ReleaseWithFlyersDto,
  UserFlyerStatus,
} from '@kinowki/shared';

import { integration, testMongoUrl } from '../../test/mongo';
import { DistributorModule } from '../distributor/distributor.module';
import { FilmGroupModule } from '../film-group/film-group.module';
import { FlyerModule } from '../flyer/flyer.module';
import { ApiHttpModule } from '../http/api-http.module';
import { seedFilmFlyerCounts } from '../migrations/versions/007-film-flyer-counts';
import { seedReleaseFlyerCounts } from '../migrations/versions/008-release-flyer-counts';
import { ReleaseModule } from '../release/release.module';
import { TagModule } from '../tag/tag.module';
import { UserFlyerModule } from '../user-flyer/user-flyer.module';
import { UserModule } from '../user/user.module';

integration('Film catalogue (MongoDB)', () => {
  let app: INestApplication;
  let db: Connection;
  let reads = 0;
  const id = (n: number) => new Types.ObjectId(n.toString(16).padStart(24, '0'));
  const group = id(100);
  const me = id(101);
  const other = id(102);
  const films = Array.from({ length: 20 }, (_, i) => ({
    _id: id(i + 1),
    title: 'Film ' + String(i).padStart(2, '0'),
    originalTitle: 'Original ' + i,
    description: 'Unneeded description',
    year: 2020 - i,
    firstLetter: 'F',
    group,
    genres: [6, 36],
    imdb: 10000 + i,
    filmweb: 20000 + i,
  }));
  const releases = films.flatMap((film, i) =>
    ['2026-03-01', '2026-02-00'].map((date, j) => ({
      _id: id(200 + i * 2 + j),
      film: film._id,
      date,
      distributors: [id(112), id(111)],
      releaseType: 1,
      note: 'note',
    }))
  );
  const flyers = releases.map((release, i) => ({
    _id: id(300 + i),
    releases: [release._id],
    filterName: 'Only in editor',
    kind: 2,
    sortDate: release.date,
    sortName: 'Flyer ' + i,
    tags: [id(114), id(113)],
    images: [],
  }));
  const shared = {
    ...flyers[0],
    _id: id(400),
    releases: [id(200), id(201), id(202)],
    kind: 1,
    kindNote: 'Cinema only',
    note: 'Second edition',
    orientation: FlyerOrientation.PORTRAIT,
    type: 1,
    size: id(505),
    images: [{ original: 'first' }, { original: 'second' }],
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ApiHttpModule,
        ReleaseModule,
        MongooseModule.forRoot(testMongoUrl(), { dbName: 'catalog_test_' + randomUUID(), monitorCommands: true }),
        FilmGroupModule,
        FlyerModule,
        UserModule,
        UserFlyerModule,
        DistributorModule,
        TagModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use(
      (
        req: { headers: Record<string, string>; user?: { _id: string; role?: string } },
        _res: unknown,
        next: () => void
      ) => {
        const session = req.headers['x-test-user'];
        if (session) req.user = { _id: me.toString(), role: session === 'admin' ? 'admin' : 'user' };
        next();
      }
    );
    await app.listen(0, '127.0.0.1');
    db = app.get<Connection>(getConnectionToken());
    await db.collection('filmgroups').insertOne({ _id: group, name: 'Cykl filmowy' });
    await db
      .collection('films')
      .insertMany([...films, { _id: id(110), title: 'Solo', description: 'Hidden', year: 2025, genres: [] }]);
    await db.collection('distributors').insertMany([
      { _id: id(111), name: 'A', firstYear: 2026, lastYear: 2026, pastReleasesCount: 3, flyerProbability: 66 },
      { _id: id(112), name: 'B', logo: 'studio-b.png', releasesCount: 123, firstYear: 2026, lastYear: 2026 },
    ]);
    await db.collection('tags').insertMany([
      { _id: id(113), name: 'X' },
      { _id: id(114), name: 'Y' },
    ]);
    await db.collection('releases').insertMany(releases);
    await db.collection('flyers').insertMany([...flyers, shared]);
    await seedFilmFlyerCounts.run(db);
    await seedReleaseFlyerCounts.run(db);
    await db.collection('userflyers').insertMany([
      { _id: id(501), user: me, flyer: shared._id, status: UserFlyerStatus.TRADE, note: 'mine' },
      { _id: id(502), user: other, flyer: shared._id, status: UserFlyerStatus.WANT, note: 'private' },
    ]);
    await db.collection('users').insertMany([
      {
        _id: me,
        name: 'Collector',
        email: 'me@example.test',
        isActive: true,
        password: 'secret',
        haveTotal: 999,
        tradeTotal: 999,
        wantTotal: 999,
      },
      { _id: other, name: 'Absent', email: 'hidden@example.test', isActive: false },
      { _id: id(103), name: 'Empty', email: 'empty@example.test', isActive: true },
    ]);
    db.getClient().on('commandStarted', ({ commandName }) => {
      if (['find', 'aggregate', 'getMore'].includes(commandName)) reads++;
    });
  }, 30000);

  afterAll(async () => {
    if (db?.readyState === 1) await db.dropDatabase();
    await app?.close();
  });

  async function get<T>(path: string, signedIn: boolean | 'admin' = true): Promise<T> {
    reads = 0;
    const response = await fetch((await app.getUrl()) + '/' + path, {
      headers: signedIn ? { 'x-test-user': signedIn === 'admin' ? 'admin' : '1' } : {},
    });
    expect(response.status).toBe(200);
    return response.json();
  }

  describe('admin catalog audit', () => {
    const audit = (query: string) => get<PageResponseDto<CatalogIssueDto>>('catalog-audit?check=' + query, 'admin');

    it('requires an administrator and a valid check, with a year for mini scans', async () => {
      const url = (await app.getUrl()) + '/catalog-audit?check=';
      expect((await fetch(url + 'scans')).status).toBe(401);
      expect((await fetch(url + 'scans', { headers: { 'x-test-user': '1' } })).status).toBe(403);
      for (const invalid of ['other', 'mini', 'mini&year=x', 'size&year=2026', 'scans&rows=500']) {
        expect((await fetch(url + invalid, { headers: { 'x-test-user': 'admin' } })).status).toBe(400);
      }
    });

    it('returns only the requested fields and counts before pagination', async () => {
      for (const check of ['genres', 'imdb', 'filmweb']) {
        expect((await audit(check)).data).toEqual([{ _id: String(id(110)), kind: 'film', name: 'Solo', year: 2025 }]);
      }
      expect((await audit('logo')).data).toEqual([
        { _id: String(id(111)), kind: 'distributor', name: 'A', revision: 0 },
      ]);
      for (const check of ['scans', 'size']) {
        expect(await audit(check + '&rows=1&first=1')).toMatchObject({
          data: [{ _id: String(flyers[2]._id), kind: 'flyer', name: 'Flyer 2', date: '2026-03-01' }],
          totalRecords: 40,
        });
      }
    });

    it('stops reporting a film as soon as it has a release, even a future one without flyers', async () => {
      expect(await audit('releases')).toMatchObject({
        data: [{ _id: String(id(110)), kind: 'film', name: 'Solo', year: 2025 }],
        totalRecords: 1,
      });

      const release = { ...releases[0], _id: id(950), film: id(110), date: '2099-01-00' };
      const rows = db.collection('releases');
      await rows.insertOne(release);
      try {
        expect(await audit('releases')).toMatchObject({ data: [], totalRecords: 0 });
      } finally {
        await rows.deleteOne({ _id: release._id });
      }
    });

    it('counts blank sides as recorded and requires only one side for stickers and tattoos', async () => {
      const rows = db.collection('flyers');
      const front = { original: 'front.jpg', thumbnail: 'frontth.jpg' };
      const blank = { original: 'blank' };
      const base = { ...flyers[0], sortDate: '2027-01-01' };
      const samples = [
        { ...base, _id: id(910), type: 1, images: [front] },
        { ...base, _id: id(911), type: 10, images: [] },
        { ...base, _id: id(912), type: 10, images: [front] },
        { ...base, _id: id(913), images: [front, { original: '' }] },
        { ...base, _id: id(914), type: 1, images: [front, { original: 'back.jpg' }] },
        { ...base, _id: id(915), type: 1, images: [front, blank] },
        { ...base, _id: id(916), type: 1, images: [blank, front] },
        { ...base, _id: id(917), type: 9, images: [] },
        { ...base, _id: id(918), type: 9, images: [front] },
        { ...base, _id: id(919), type: 8, images: [front] }, // Lesson plans still require both sides.
      ];
      try {
        await rows.insertMany(samples);
        const page = await audit('scans&rows=5');
        expect(page.totalRecords).toBe(flyers.length + 5);
        expect(page.data.map((item) => item._id)).toEqual([910, 911, 913, 917, 919].map((n) => String(id(n))));
      } finally {
        await rows.deleteMany({ _id: { $in: samples.map((sample) => sample._id) } });
      }
    });

    it('lists each flyer once with only the real sides missing a separate thumbnail', async () => {
      const rows = db.collection('flyers');
      const front = { original: 'front.jpg', thumbnail: 'frontth.jpg' };
      const blank = { original: 'blank' };
      const partial = { ...flyers[0], _id: id(901), images: [front, { original: 'back.jpg' }, blank] };
      const complete = { ...flyers[0], _id: id(902), images: [front, blank, { original: '' }] };
      try {
        await rows.insertMany([partial, complete]);
        const page = await audit('hq');
        expect(page.totalRecords).toBe(2);
        expect(page.data).toContainEqual({
          _id: String(partial._id),
          kind: 'flyer',
          name: partial.sortName,
          date: partial.sortDate,
          paths: ['back.jpg'],
        });
        expect(page.data).toContainEqual(
          expect.objectContaining({
            _id: String(shared._id),
            paths: expect.arrayContaining(['first', 'second']),
          })
        );
        await rows.updateOne(
          { _id: partial._id },
          {
            $set: {
              images: [
                { original: 'a.jpg', thumbnail: null },
                { original: 'b.jpg', thumbnail: '' },
              ],
            },
          }
        );
        expect((await audit('hq')).data).toContainEqual(
          expect.objectContaining({
            _id: String(partial._id),
            paths: expect.arrayContaining(['a.jpg', 'b.jpg']),
          })
        );
      } finally {
        await rows.deleteMany({ _id: { $in: [partial._id, complete._id] } });
      }
    });

    it('ignores blank sides and same-flyer repeats, and finds shared scans across different flyers', async () => {
      const rows = db.collection('flyers');
      const setPaths = (i: number, paths: string[]) =>
        rows.updateOne({ _id: flyers[i]._id }, { $set: { images: paths.map((original) => ({ original })) } });
      try {
        await setPaths(0, ['blank', 'blank']);
        await setPaths(1, ['blank', '/abc.jpg', 'abc.jpg']);
        expect((await audit('duplicates')).data).toEqual([]);
        await setPaths(2, ['https://cdn.kinowki.pl/abc.jpg?v=2', 'blank']);
        expect((await audit('duplicates')).data).toEqual(
          [1, 2].map((i) => ({
            _id: String(flyers[i]._id),
            kind: 'flyer',
            name: flyers[i].sortName,
            date: flyers[i].sortDate,
            paths: ['abc.jpg'],
          }))
        );
        expect((await audit('scans')).totalRecords).toBe(37);
        expect((await audit('mini&year=2026')).totalRecords).toBe(3);
        expect((await audit('mini&year=2025')).totalRecords).toBe(0);
      } finally {
        for (const i of [0, 1, 2]) await setPaths(i, []);
      }
    });
  });

  it('does not expose individual status records or private notes via generic routes', async () => {
    const url = (await app.getUrl()) + '/user-flyer/' + id(502);
    for (const method of ['GET', 'DELETE']) {
      const response = await fetch(url, { method, headers: { 'x-test-user': '1' } });
      expect(response.status).toBe(404);
      expect(await response.text()).not.toContain('private');
    }
    const anonymous = await fetch(url);
    expect(anonymous.status).toBe(404);
    expect(await db.collection('userflyers').findOne({ _id: id(502) })).toMatchObject({ note: 'private' });
  });

  it('protects administrative writes and requires a session for personal changes', async () => {
    const base = await app.getUrl();
    for (const resource of ['film', 'film-group', 'release', 'flyer', 'tag', 'distributor', 'user']) {
      for (const method of ['POST', 'PUT', 'DELETE']) {
        const path = '/' + resource + (method === 'POST' ? '' : '/' + id(502));
        for (const signedIn of [false, true]) {
          const response = await fetch(base + path, { method, headers: signedIn ? { 'x-test-user': '1' } : {} });
          expect({ path, method, status: response.status }).toEqual({ path, method, status: signedIn ? 403 : 401 });
        }
      }
    }
    const response = await fetch(base + '/user-flyer/' + id(502), {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 1 }),
    });
    expect(response.status).toBe(401);
  });

  it('keeps distributor ordering, filtered counts and pagination on named lists', async () => {
    expect(await get('distributor?rows=1')).toMatchObject({ data: [{ name: 'B' }], totalRecords: 2 });
    expect(await get('distributor?name=A')).toMatchObject({ data: [{ name: 'A' }], totalRecords: 1 });
    expect(await get('tag?first=1&rows=1')).toMatchObject({ data: [{ name: 'Y' }], totalRecords: 2 });
  });

  it('rejects unknown distributor filters and custom ordering', async () => {
    const url = await app.getUrl();
    expect((await fetch(url + '/distributor?activity=unknown')).status).toBe(400);
    expect((await fetch(url + '/distributor?sort=name')).status).toBe(400);
  });

  it('counts current and future releases as active before pagination, even after a gap', async () => {
    const year = new Date().getUTCFullYear();
    const records = [
      { _id: id(701), name: 'Case Previous', firstYear: year - 1, lastYear: year - 1, releasesCount: 1 },
      { _id: id(702), name: 'Case Gap', firstYear: year - 1, lastYear: year + 1, releasesCount: 2 },
      { _id: id(703), name: 'Case January', firstYear: year, lastYear: year, releasesCount: 1 },
      { _id: id(704), name: 'Case Future', firstYear: year + 1, lastYear: year + 1, releasesCount: 1 },
      { _id: id(705), name: 'Case December', firstYear: year, lastYear: year + 1, releasesCount: 2 },
      { _id: id(706), name: 'Case Empty', firstYear: null, lastYear: null, releasesCount: 0 },
    ];
    const dates = [
      { _id: id(711), date: `${year - 1}-12-31`, distributors: [id(701), id(702)] },
      { _id: id(712), date: `${year}-01-00`, distributors: [id(703)] },
      { _id: id(713), date: `${year}-12-31`, distributors: [id(705)] },
      { _id: id(714), date: `${year + 1}-01-00`, distributors: [id(702), id(704), id(705)] },
    ];
    await db.collection('distributors').insertMany(records);
    await db.collection('releases').insertMany(dates);
    try {
      expect(await get('distributor?name=Case&activity=active&first=1&rows=3')).toMatchObject({
        counts: { active: 4, archive: 1, all: 6 },
        data: [
          { name: 'Case Gap', isArchived: false },
          { name: 'Case Future', isArchived: false },
          { name: 'Case January', isArchived: false },
        ],
        totalRecords: 4,
      });
      expect(reads).toBe(1);
      expect(await get('distributor?name=Case&activity=archive')).toMatchObject({
        data: [{ name: 'Case Previous', isArchived: true }],
        totalRecords: 1,
      });
      expect(await get('distributor?name=Case')).toMatchObject({
        data: [
          { name: 'Case December', isArchived: false },
          { name: 'Case Gap', isArchived: false },
          { name: 'Case Future', isArchived: false },
          { name: 'Case January', isArchived: false },
          { name: 'Case Previous', isArchived: true },
          { name: 'Case Empty', isArchived: false },
        ],
        totalRecords: 6,
      });
      expect(reads).toBe(1);
      expect(await get('distributor/' + id(702))).toMatchObject({ data: { isArchived: false } });
    } finally {
      await db.collection('releases').deleteMany({ _id: { $in: dates.map((item) => item._id) } });
      await db.collection('distributors').deleteMany({ _id: { $in: records.map((item) => item._id) } });
    }
  });

  it('loads all releases of one film for administrators without loading flyers', async () => {
    const path = 'film/' + films[0]._id + '/edit';
    const url = (await app.getUrl()) + '/' + path;
    expect((await fetch(url)).status).toBe(401);
    expect((await fetch(url, { headers: { 'x-test-user': '1' } })).status).toBe(403);
    const { data } = await get<ApiResponseDto<FilmEditDto>>(path, 'admin');
    expect(reads).toBe(2);
    expect(data).toMatchObject({ _id: films[0]._id.toString(), revision: 0, group: group.toString() });
    expect(data.releases.map((release) => release.date)).toEqual(['2026-02-00', '2026-03-01']);
    expect(data.releases[0].distributors.map((item) => item._id)).toEqual([id(112).toString(), id(111).toString()]);
    for (const release of data.releases) expect(release).not.toHaveProperty('flyers');
  });

  it('hydrates shared flyers for every matching release and counts each appearance', async () => {
    const page = await get<PageResponseDto<FilmWithReleasesDto>>('film?rows=20');
    expect(reads).toBeLessThanOrEqual(3);
    expect(page.totalRecords).toBe(21);
    expect(page.data).toHaveLength(20);
    const [first, second] = page.data;
    expect(first).not.toHaveProperty('description');
    expect(first.releases[0].flyers[0]).not.toHaveProperty('filterName');
    expect(first.releases[0].distributors[0]).not.toHaveProperty('releasesCount');
    expect(first.flyerCount).toBe(4);
    expect(second.flyerCount).toBe(3);
    expect(first.releases[0].date).toBe('2026-02-00');
    expect(first.releases[0].distributors).toMatchObject([
      { name: 'B', logo: 'studio-b.png' },
      { name: 'A', pastReleasesCount: 3, flyerProbability: 66 },
    ]);
    for (const release of [...first.releases, second.releases[1]]) {
      expect(release.flyers[0]).toEqual({
        _id: shared._id.toString(),
        images: shared.images,
        orientation: shared.orientation,
        userFlyer: expect.objectContaining({ note: 'mine' }),
        trade: [me.toString()],
        have: [],
        want: [other.toString()],
      });
    }
    expect(JSON.stringify(page)).not.toContain('private');
  });

  it('filters films before paging and hides empty releases only on the filtered list', async () => {
    const film = { ...films[0], _id: id(951), title: 'Film 00 B', flyerCount: 0, imdb: 10951, filmweb: 20951 };
    const release = { ...releases[0], _id: id(952), film: film._id };
    await db.collection('films').insertOne(film);
    try {
      await db.collection('releases').insertMany([release, { ...release, _id: id(953), film: films[1]._id }]);
      const page = await get<PageResponseDto<FilmWithReleasesDto>>(
        'film?withFlyers=1&rows=1&first=1&letter=F&genres=6,36'
      );
      expect(reads).toBeLessThanOrEqual(3);
      expect(page.totalRecords).toBe(20);
      expect(page.data).toMatchObject([{ title: 'Film 01', flyerCount: 3 }]);
      expect(page.data[0].releases[0]).not.toHaveProperty('flyerCount');
      expect(page.data[0].releases.map((row) => row._id)).toEqual([String(id(203)), String(id(202))]);
      const unfiltered = await get<PageResponseDto<FilmWithReleasesDto>>('film?title=Film%2001');
      expect(unfiltered.data[0].releases).toHaveLength(3);
      const group = await get<{ data: FilmGroupDetailsDto }>('film-group/film/' + films[1]._id);
      expect(group.data.films.find((row) => row._id === String(films[1]._id))?.releases).toHaveLength(3);
      expect(await get('film?withFlyers=1&letter=S')).toMatchObject({ data: [], totalRecords: 0 });
    } finally {
      await db.collection('releases').deleteMany({ _id: { $in: [release._id, id(953)] } });
      await db.collection('films').deleteOne({ _id: film._id });
    }
  });

  it('keeps filters, pagination, empty pages and films without releases', async () => {
    const page = await get<PageResponseDto<FilmWithReleasesDto>>('film?title=Original&letter=f&first=1&rows=1');
    expect(reads).toBeLessThanOrEqual(3);
    expect(page.totalRecords).toBe(20);
    expect(page.data).toMatchObject([{ title: 'Film 01' }]);
    expect(await get<PageResponseDto<FilmWithReleasesDto>>('film?title=Original&first=20')).toMatchObject({
      data: [],
      totalRecords: 20,
    });
    expect(await get('film?first=21')).toMatchObject({ data: [], totalRecords: 21 });
    expect(await get('film?letter=Z')).toMatchObject({ data: [], totalRecords: 0 });
    const solo = await get<{ data: FilmGroupDetailsDto }>('film-group/film/' + id(110));
    expect(solo.data.films[0]).not.toHaveProperty('description');
    expect(solo).toMatchObject({
      data: { group: { virtual: true, name: 'Solo' }, films: [{ releases: [], flyerCount: 0 }] },
    });
  });

  it('sorts the group and keeps anonymous statuses public', async () => {
    const { data } = await get<{ data: FilmGroupDetailsDto }>('film-group/film/' + films[0]._id, false);
    expect(reads).toBeLessThanOrEqual(4);
    expect(data.group).toEqual({ id: group.toString(), name: 'Cykl filmowy', virtual: false });
    expect(data.films[0].year).toBe(2001);
    const flyer = data.films[19].releases[0].flyers[0];
    expect(flyer).toMatchObject({
      type: shared.type,
      size: String(shared.size),
      note: shared.note,
      kindNote: shared.kindNote,
      trade: [me.toString()],
    });
    expect(flyer).not.toHaveProperty('filterName');
    expect(flyer.userFlyer).toBeUndefined();
  });

  it('keeps release pagination, filters, sorting and statuses', async () => {
    const result = await get<PageResponseDto<ReleaseWithFlyersDto>>('release?year=2026&month=2&rows=20');
    expect(reads).toBeLessThanOrEqual(2);
    expect(result.totalRecords).toBe(20);
    const summary = {
      _id: films[0]._id.toString(),
      year: 2020,
      title: 'Film 00',
      originalTitle: 'Original 0',
      genres: [6, 36],
      imdb: 10000,
      filmweb: 20000,
    };
    expect(result.data[0].film).toEqual(summary);
    expect(result.data[0].distributors.find((item) => item.name === 'B')?.logo).toBe('studio-b.png');
    expect(result.data[0].flyers[0].userFlyer?.note).toBe('mine');
    const distributor = await get<PageResponseDto<ReleaseWithFlyersDto>>(
      'release?first=0&rows=10&distributor=' + id(111)
    );
    expect(reads).toBeLessThanOrEqual(2);
    expect(distributor.data[0]).toMatchObject({ date: '2026-03-01', film: summary });
    expect(distributor.data[0]).not.toHaveProperty('flyerCount');
    expect(distributor.data[0].distributors.find((item) => item.name === 'A')).toMatchObject({
      pastReleasesCount: 3,
      flyerProbability: 66,
    });
    expect(distributor.data.map((release) => release.film?.genres)).toEqual(
      films.slice(0, 10).map((film) => film.genres)
    );

    const page = await get<PageResponseDto<ReleaseWithFlyersDto>>('release?film=Film%2000&distributor=' + id(111));
    expect(page.data).toMatchObject([{ date: '2026-03-01' }, { date: '2026-02-00' }]);
    expect(page.data[0].film).toEqual(summary);
  });

  it('filters distributor releases before pagination and counts complete years independently', async () => {
    const extra = ['2027-01-00', '2026-12-01'].map((date, i) => ({ ...releases[0], _id: id(811 + i), date }));
    await db.collection('releases').insertMany(extra);
    const path = 'release?first=0&rows=1&distributor=' + id(111);
    try {
      expect(await get(path + '&year=2026&withFlyers=1')).toMatchObject({
        totalRecords: 40,
        data: [{ date: '2026-03-01' }],
        stats: {
          distributor: { _id: String(id(111)), name: 'A' },
          years: [
            { year: 2027, releases: 1, withFlyers: 0, flyers: 0 },
            { year: 2026, releases: 41, withFlyers: 40, flyers: 43 },
          ],
        },
      });
      const next = await get<PageResponseDto<ReleaseWithFlyersDto>>(
        'release?first=1&rows=1&distributor=' + id(111) + '&year=2026&withFlyers=1&omitStats=1'
      );
      expect(next).not.toHaveProperty('stats');
      expect(next).toMatchObject({ totalRecords: 40, data: [{ date: '2026-03-01', film: { title: 'Film 01' } }] });
      expect(await get(path + '&year=2027&withFlyers=1&omitStats=1')).toMatchObject({ totalRecords: 0, data: [] });
      expect(await get(path + '&year=2027&omitStats=1')).toMatchObject({
        totalRecords: 1,
        data: [{ date: '2027-01-00' }],
      });
      expect(await get(path + '&year=2027')).toMatchObject({ totalRecords: 1, data: [{ date: '2027-01-00' }] });
      expect(await get(path + '&year=2027&withFlyers=1')).toMatchObject({
        totalRecords: 0,
        data: [],
        stats: { distributor: { name: 'A' } },
      });
    } finally {
      await db.collection('releases').deleteMany({ _id: { $in: extra.map((item) => item._id) } });
    }
  });

  it('only loads the fields used for selecting releases and generating flyer names', async () => {
    const page = await get<PageResponseDto<ReleaseOptionDto>>('release/options?film=Film&first=1&rows=1');
    expect(reads).toBe(1);
    expect(page.totalRecords).toBe(40);
    expect(page.data).toEqual([
      {
        _id: id(203).toString(),
        date: '2026-02-00',
        releaseType: 1,
        note: 'note',
        film: { title: 'Film 01', originalTitle: 'Original 1' },
      },
    ]);
  });

  it('pages flyers before hydration, preserves editor data and excludes private notes', async () => {
    const path = 'flyer?flyerTags=' + id(114) + '&flyerKind=1&rows=1';
    const page = await get<PageResponseDto<LargeFlyerDto>>(path);
    expect(reads).toBeLessThanOrEqual(2);
    expect(page.totalRecords).toBe(1);
    const [flyer] = page.data;
    expect(flyer).toMatchObject({
      filterName: 'Only in editor',
      tags: [{ name: 'Y' }, { name: 'X' }],
      userFlyer: { note: 'mine' },
      trade: [me.toString()],
      want: [other.toString()],
    });
    expect(flyer.releases.map((r) => r._id)).toEqual(shared.releases.map(String));
    expect(flyer.releases.map((r) => r.flyerCount)).toEqual([2, 2, 2]);
    expect(flyer.releases[0].distributors).toEqual([
      { _id: String(id(112)), name: 'B', logo: 'studio-b.png' },
      { _id: String(id(111)), name: 'A' },
    ]);
    expect(flyer.releases[0].film).toMatchObject({
      imdb: films[0].imdb,
      filmweb: films[0].filmweb,
      genres: films[0].genres,
    });
    expect(flyer.releases[0].film).not.toHaveProperty('description');
    expect(flyer).not.toHaveProperty('sortName');
    expect(flyer).not.toHaveProperty('sortDate');
    expect(flyer).toMatchObject({ revision: 0, note: shared.note });
    expect(JSON.stringify(page)).not.toContain('private');
    const anonymous = await get<PageResponseDto<LargeFlyerDto>>(path, false);
    expect(anonymous.data[0].userFlyer).toBeUndefined();
    expect(anonymous.data[0].trade).toEqual([me.toString()]);
  });

  it('counts and loads only flyers for the selected release, not the whole film', async () => {
    const page = await get<PageResponseDto<LargeFlyerDto>>('flyer?rows=10');
    const only = page.data.find((item) => item._id === String(flyers[3]._id));
    expect(only?.releases[0].flyerCount).toBe(1);

    const path = 'release/' + id(200) + '/flyers';
    const gallery = await get<PageResponseDto<GalleryFlyerDto>>(path);
    expect(gallery.totalRecords).toBe(2);
    expect(gallery.data.map((item) => item._id).sort()).toEqual([String(flyers[0]._id), String(shared._id)]);
    expect(gallery.data.find((item) => item._id === String(shared._id))).toMatchObject({
      note: shared.note,
      images: shared.images,
      userFlyer: { note: 'mine' },
    });
    const guest = await get<PageResponseDto<GalleryFlyerDto>>(path, false);
    expect(guest.data.every((item) => !item.userFlyer)).toBe(true);
    expect(JSON.stringify(guest)).not.toContain('private');
  });

  it('loads one complete flyer for editing only for administrators', async () => {
    const path = 'flyer/' + shared._id + '/edit';
    const url = (await app.getUrl()) + '/' + path;
    expect((await fetch(url)).status).toBe(401);
    expect((await fetch(url, { headers: { 'x-test-user': '1' } })).status).toBe(403);
    const { data } = await get<ApiResponseDto<FlyerDto>>(path, 'admin');
    expect(reads).toBe(1);
    expect(data).toMatchObject({ revision: 0, images: shared.images, note: shared.note });
    expect(data.releases.map(({ _id }) => _id)).toEqual(shared.releases.map(String));
    expect(data.tags.map(({ _id }) => _id)).toEqual(shared.tags.map(String));
    expect(data).not.toHaveProperty('trade');
  });

  it('returns an ordered public passport in one query without images, editor fields or user data', async () => {
    const path = 'flyer/' + shared._id + '/passport';
    const { data } = await get<ApiResponseDto<FlyerPassportDto>>(path, false);
    expect(reads).toBe(1);
    expect(data).toEqual({
      _id: String(shared._id),
      kind: shared.kind,
      kindNote: shared.kindNote,
      note: shared.note,
      orientation: shared.orientation,
      type: shared.type,
      size: String(shared.size),
      tags: [
        { _id: String(id(114)), name: 'Y' },
        { _id: String(id(113)), name: 'X' },
      ],
      releases: releases.slice(0, 3).map((release, index) => {
        const { _id, title, originalTitle, year, imdb, filmweb, genres } = films[Math.floor(index / 2)];
        return {
          _id: String(release._id),
          date: release.date,
          releaseType: release.releaseType,
          note: release.note,
          distributors: [
            { _id: String(id(112)), name: 'B', logo: 'studio-b.png' },
            { _id: String(id(111)), name: 'A' },
          ],
          film: { _id: String(_id), title, originalTitle, year, imdb, filmweb, genres },
        };
      }),
    });
    expect((await get<ApiResponseDto<FlyerPassportDto>>(path, 'admin')).data).toEqual(data);
    expect(reads).toBe(1);
  });

  it('validates passport ids and returns 404 for absent flyers', async () => {
    const base = (await app.getUrl()) + '/flyer/';
    expect((await fetch(base + 'invalid/passport')).status).toBe(400);
    expect((await fetch(base + id(999) + '/passport')).status).toBe(404);
  });

  it('shares public home statistics without inactive users or personal data', async () => {
    const response = await get('home', false);
    expect(response).toMatchObject({ data: { stats: { films: 21, flyers: 41, distributors: 2, users: 2 } } });
    expect(await get('home')).toEqual(response);
    expect(reads).toBe(0);
  });

  it('uses date order for exchanges', async () => {
    const film = { _id: String(films[0]._id), title: 'Film 00' };
    const exchange = await get<PageResponseDto<ExchangeFlyerDto>>('user-flyer?state=want&user=' + other);
    expect(reads).toBe(1);
    expect(exchange.data[0].releases[0]).toEqual({ _id: String(id(201)), date: '2026-02-00', film });
    expect(exchange.data[0]).toMatchObject({ userFlyer: { note: 'mine' }, want: [String(other)], trade: [String(me)] });
    expect(Object.keys(exchange.data[0]).sort()).toEqual(
      ['_id', 'images', 'orientation', 'userFlyer', 'have', 'trade', 'want', 'sortDate', 'releases'].sort()
    );
    expect(JSON.stringify(exchange)).not.toContain('private');
  });

  it('restricts the extra exchange lists to signed-in viewers and existing collectors', async () => {
    const base = (await app.getUrl()) + '/user-flyer?state=';
    for (const state of ['unmarked', 'unwanted']) {
      const url = base + state + '&user=';
      expect((await fetch(url + me)).status).toBe(401);
      const headers = { 'x-test-user': '1' };
      expect((await fetch(url + id(999), { headers })).status).toBe(404);
      expect((await fetch(url + me, { headers })).status).toBe(200);
    }
    const result = await get('user?first=0&rows=1');
    expect(result).toMatchObject({
      data: [{ otherTotals: { unmarked: expect.any(Number), unwanted: expect.any(Number) } }],
    });
  });

  it('pages only active names without exposing contact or account fields', async () => {
    expect(await get('user/names', false)).toEqual({
      message: expect.any(String),
      totalRecords: 2,
      data: [
        { _id: String(me), name: 'Collector' },
        { _id: String(id(103)), name: 'Empty' },
      ],
    });
    expect(reads).toBe(1);
    expect(await get('user/names?first=1&rows=1')).toEqual({
      message: expect.any(String),
      totalRecords: 2,
      data: [{ _id: String(id(103)), name: 'Empty' }],
    });
    expect(await get('user/' + me, false)).toEqual({
      message: expect.any(String),
      data: { _id: String(me), name: 'Collector', email: 'me@example.test' },
    });
  });

  async function save(path: string, body: object): Promise<SavedFlyerStatusDto> {
    const response = await fetch((await app.getUrl()) + '/user-flyer' + path, {
      method: path ? 'PUT' : 'POST',
      headers: { 'x-test-user': '1', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    expect(response.status).toBe(path ? 200 : 201);
    return response.json();
  }

  it('keeps trade-only flyers marked, matched and out of collection lists and totals', async () => {
    const path = '/' + id(501);
    const directory = 'user?first=0&rows=1';
    const collection = 'user-flyer?state=have&user=' + me;
    const before = await get<{ data: { otherTotals: { unmarked: number } }[] }>(directory);
    expect(before.data[0]).toMatchObject({ haveTotal: 1, tradeTotal: 1 });
    expect(await get(collection)).toMatchObject({ totalRecords: 1 });
    try {
      const excluded = await save(path, { inCollection: false });
      expect(excluded.data).toMatchObject({ inCollection: false, note: 'mine', status: UserFlyerStatus.TRADE });
      expect(excluded.statuses).toEqual({ have: [], trade: [String(me)], tradeOnlyCount: 1, want: [String(other)] });
      expect(await get(directory)).toMatchObject({
        data: [
          {
            haveTotal: 0,
            tradeTotal: 1,
            otherTotals: before.data[0].otherTotals,
          },
        ],
      });
      expect(await get(collection)).toMatchObject({ totalRecords: 0 });
      expect(await get('user-flyer?state=trade&user=' + me, false)).toMatchObject({
        totalRecords: 1,
        data: [{ tradeOnlyCount: 1, trade: [String(me)] }],
      });
      expect(await get('user-flyer?state=want-match&user=' + other)).toMatchObject({ totalRecords: 1 });
      const year = await get<PageResponseDto<CollectionFlyerDto>>('flyer/collection?year=2026');
      expect(year.data.find((item) => item._id === String(shared._id))).toMatchObject({
        tradeOnlyCount: 1,
        userFlyer: { inCollection: false, note: 'mine' },
      });
      expect((await save(path, { note: 'edited' })).data.inCollection).toBe(false);
      const restored = await save(path, { inCollection: true });
      expect(restored.statuses.tradeOnlyCount).toBeUndefined();
      expect(await get(collection)).toMatchObject({ totalRecords: 1 });
      expect(await db.collection('userflyers').findOne({ _id: id(501) })).not.toHaveProperty('inCollection');
      await save('', { flyer: String(shared._id), status: UserFlyerStatus.TRADE, inCollection: false });
      expect(await get(collection)).toMatchObject({ totalRecords: 0 });
      await save(path, { status: UserFlyerStatus.HAVE });
      expect(await db.collection('userflyers').findOne({ _id: id(501) })).not.toHaveProperty('inCollection');
    } finally {
      await save(path, { status: UserFlyerStatus.TRADE, inCollection: true, note: 'mine' });
    }
  });

  it('returns only public owners and the saved record on status and note changes', async () => {
    const created = await save('', { flyer: String(id(300)), flyerName: 'Flyer 0', status: UserFlyerStatus.HAVE });
    expect(created.statuses).toEqual({ have: [String(me)], trade: [], want: [] });
    reads = 0;
    const updated = await save('/' + id(501), { note: 'changed' });
    expect(reads).toBe(1);
    expect(updated.data).toMatchObject({ note: 'changed', status: UserFlyerStatus.TRADE });
    expect(updated.statuses).toEqual({ have: [], trade: [String(me)], want: [String(other)] });
    expect(JSON.stringify(updated)).not.toContain('private');
    reads = 0;
    const hidden = await save('/' + id(501), { status: UserFlyerStatus.UNWANTED });
    expect(reads).toBe(1);
    expect(hidden.statuses).toEqual({ have: [], trade: [], want: [String(other)] });
    expect(await get('user?first=0&rows=1', false)).toEqual({
      message: expect.any(String),
      totalRecords: 2,
      data: [
        {
          _id: String(me),
          name: 'Collector',
          email: 'me@example.test',
          recentlyActive: true,
          haveTotal: 1,
          tradeTotal: 0,
          wantTotal: 0,
        },
      ],
    });
    expect(reads).toBe(1);
    expect(await get('user?first=2&rows=1')).toMatchObject({ totalRecords: 2, data: [] });
    expect(await db.collection('users').findOne({ _id: me })).toMatchObject({
      haveTotal: 999,
      tradeTotal: 999,
      wantTotal: 999,
    });
    await save('/' + id(501), { status: UserFlyerStatus.TRADE, note: 'mine' });
  });

  it('keeps releases with a missing film in list and editor responses', async () => {
    await db.collection('releases').insertOne({ _id: id(990), date: '2027-01-02', film: id(991), distributors: [] });
    await db.collection('flyers').insertOne({ _id: id(992), filterName: 'Orphan', tags: [], releases: [id(990)] });
    expect(await get('release?year=2027&month=1')).toMatchObject({ totalRecords: 1, data: [{ film: null }] });
    expect(await get('flyer?filterName=Orphan')).toMatchObject({ data: [{ releases: [{ film: null }] }] });
    expect(await get('flyer/' + id(992) + '/passport')).toMatchObject({ data: { releases: [{ film: null }] } });
  });

  it('keeps empty releases and does not duplicate a flyer with repeated references', async () => {
    const solo = id(603);
    await db.collection('films').insertOne({ _id: solo, title: 'Standalone', year: 2026, genres: [], flyerCount: 1 });
    await db.collection('releases').insertMany([
      { _id: id(600), date: '2026-01-02', film: solo, distributors: [] },
      { _id: id(601), date: '2026-02-02', film: solo, distributors: [] },
    ]);
    await db.collection('flyers').insertOne({ _id: id(602), tags: [], releases: [id(601), id(601), id(700)] });
    const page = await get<PageResponseDto<FilmWithReleasesDto>>('film?title=Standalone');
    expect(page.data[0]).toMatchObject({
      flyerCount: 1,
      releases: [{ flyers: [] }, { flyers: [{ _id: id(602).toString(), have: [], trade: [], want: [] }] }],
    });
  });

  it('requires a signed-in user for collection reads and rejects missing years and custom page sizes', async () => {
    const url = (await app.getUrl()) + '/flyer/collection?';
    expect((await fetch(url + 'year=2026')).status).toBe(401);
    expect((await fetch(url + 'year=2026', { headers: { 'x-test-user': '1' } })).status).toBe(200);
    for (const query of ['', 'year=999', 'year=2026&first=-1', 'year=2026&rows=1000']) {
      const response = await fetch(url + query, { headers: { 'x-test-user': '1' } });
      expect(response.status).toBe(400);
    }
  });

  it('returns each flyer once for its earliest year, breaking date ties by Polish title even for unordered references', async () => {
    await db.collection('films').insertMany([
      { _id: id(800), title: 'Mewa' },
      { _id: id(801), title: 'Łódź', description: 'Unneeded' },
      { _id: id(802), title: 'Aktor' },
    ]);
    await db.collection('releases').insertMany([
      { _id: id(803), film: id(800), date: '1997-01-00' },
      { _id: id(804), film: id(801), date: '1997-01-00' },
      { _id: id(805), film: id(802), date: '1998-01-01' },
    ]);
    await db.collection('flyers').insertOne({
      ...shared,
      _id: id(806),
      sortDate: '1997-01-00',
      sortName: 'Łódź | Mewa | Aktor',
      filterName: 'Łódź;Mewa;Aktor',
      releases: [id(805), id(803), id(804), id(804)],
    });
    await db.collection('userflyers').insertMany([
      { _id: id(807), user: me, flyer: id(806), status: UserFlyerStatus.TRADE, note: 'mine' },
      { _id: id(808), user: other, flyer: id(806), status: UserFlyerStatus.WANT, note: 'private' },
    ]);
    const result = await get<PageResponseDto<CollectionFlyerDto>>('flyer/collection?year=1997');
    expect(reads).toBe(1);
    expect(result.totalRecords).toBe(1);
    expect(result.data).toEqual([
      {
        _id: String(id(806)),
        sortDate: '1997-01-00',
        sortName: 'Łódź | Mewa | Aktor',
        filterName: 'Łódź;Mewa;Aktor',
        orientation: shared.orientation,
        images: shared.images,
        film: { _id: String(id(801)), title: 'Łódź' },
        filmCount: 3,
        have: [],
        trade: [String(me)],
        want: [String(other)],
        userFlyer: {
          _id: String(id(807)),
          user: String(me),
          status: UserFlyerStatus.TRADE,
          note: 'mine',
        },
      },
    ]);
    expect(await get('flyer/collection?year=1998')).toMatchObject({ totalRecords: 0, data: [] });
  });

  it('pages a large collection deterministically in one read per page and tolerates missing references', async () => {
    const batch = Array.from({ length: collectionPageSize + 1 }, (_, i) => ({
      ...flyers[0],
      _id: id(1000 + i),
      sortDate: '1999-12-31',
      releases: [id(900)],
    }));
    await db.collection('flyers').insertMany(batch);
    const page = (first: number) =>
      get<PageResponseDto<CollectionFlyerDto>>('flyer/collection?year=1999&first=' + first, 'admin');
    const start = await page(0);
    expect(reads).toBe(1);
    expect(start.totalRecords).toBe(batch.length);
    expect(start.data.map((item) => item._id)).toEqual(
      batch.slice(0, collectionPageSize).map((item) => String(item._id))
    );
    const end = await page(collectionPageSize);
    expect(reads).toBe(1);
    expect(end.totalRecords).toBe(batch.length);
    expect(end.data).toMatchObject([{ _id: String(batch[collectionPageSize]._id), film: null, filmCount: 0 }]);
  });
});
