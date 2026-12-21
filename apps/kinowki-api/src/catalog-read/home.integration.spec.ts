import { randomUUID } from 'node:crypto';
import { createConnection, Types } from 'mongoose';

import { FlyerOrientation } from '@kinowki/shared';

import { integration, testMongoUrl } from '../../test/mongo';
import * as statistics from '../distributor/distributor-stats.service';
import { FlyerSizeDirectory } from '../flyer-size/flyer-size-directory';
import { HomeService } from './home.service';

integration('Home page (MongoDB)', () => {
  const db = createConnection();
  const id = () => new Types.ObjectId();
  const a6 = id();
  const film = id();
  const release = id();
  const date = '2026-03-01';
  const base = { releases: [release], kind: 1, type: 1, size: a6, orientation: FlyerOrientation.PORTRAIT };
  const makeService = () => new HomeService(db, new FlyerSizeDirectory(db));
  beforeAll(async () => {
    await db.openUri(testMongoUrl(), { dbName: 'home_test_' + randomUUID() });
    await db.collection('flyersizes').insertOne({ _id: a6, width: 105, height: 150, isDefault: true });
    await db.collection('films').insertOne({ _id: film, title: 'Żaba' });
    await db.collection('releases').insertOne({ _id: release, film, date, releaseType: 1 });
  });
  afterAll(async () => {
    await db.dropDatabase();
    await db.close();
  });
  beforeEach(() => {
    jest.spyOn(statistics, 'todayUtc').mockReturnValue(date);
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await db.collection('flyers').deleteMany({});
  });

  it('prefers portrait, A6, soft, then general circulation and ignores blanks', async () => {
    const images = (original: string) => [{ original: 'blank' }, { original }];
    const covers = [
      { images: images('original'), kind: 1 },
      { images: images('chain'), kind: 5 },
      { images: images('postcard'), type: 3 },
      { images: images('other'), size: id() },
      { images: images('horizontal'), orientation: FlyerOrientation.LANDSCAPE },
      { images: images('blank') },
    ];
    const flyers = db.collection('flyers');
    await flyers.insertMany(covers.map((item) => ({ ...base, ...item })));
    for (const { images: sides } of covers.slice(0, -1)) {
      const image = sides[1].original;
      expect((await makeService().read()).premieres).toEqual([{ filmId: String(film), title: 'Żaba', date, image }]);
      await flyers.deleteOne({ 'images.original': image });
    }
    expect((await makeService().read()).premieres).toEqual([]);
  });

  it('filters releases before choosing the closest per film and limiting in Polish title order', async () => {
    const films = Array.from({ length: 21 }, (_, i) => ({
      _id: id(),
      title: i === 6 ? 'Łódź' : 'Film ' + String(i).padStart(2, '0'),
    }));
    const releases = films.map(({ _id }, i) => ({
      _id: id(),
      film: _id,
      date: i === 0 ? '1999-01-01' : date,
      releaseType: [1, 2, 3, 5, 6, 4][i] ?? 1,
    }));
    const later = { _id: id(), film: films[5]._id, date: '2099-12-01', releaseType: 1 };
    await db.collection('films').insertMany(films);
    await db.collection('releases').insertMany([...releases, later]);
    await db.collection('flyers').insertMany(
      [...releases, later].map(({ _id }, i) => ({
        ...base,
        releases: [_id],
        images: [{ original: String(i) }],
      }))
    );
    const { premieres } = await makeService().read();
    expect(premieres.map((row) => row.image)).toEqual(['5', ...Array.from({ length: 14 }, (_, i) => String(i + 7))]);
  });

  it('keeps multiple editions, dates old entries by first scan, and expires the shared snapshot', async () => {
    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now);
    const firstScanAt = new Date('2026-01-05T23:15:00Z');
    await db.collection('flyers').insertMany([
      { ...base, images: [{ original: 'old', thumbnail: 'cover' }], createdAt: new Date(0), firstScanAt },
      { ...base, images: [{ original: 'new', thumbnail: '' }], firstScanAt: new Date('2026-01-01') },
      { ...base, images: [{ original: 'blank' }], firstScanAt: new Date() },
    ]);
    const home = makeService();
    const { latest } = await home.read();
    expect(latest.map((x) => [x.image, x.date])).toEqual([
      ['cover', '2026-01-06'],
      ['new', '2026-01-01'],
    ]);
    await db.collection('flyers').deleteMany({});
    expect((await home.read()).latest).toEqual(latest);
    jest.spyOn(Date, 'now').mockReturnValue(now + 15 * 60_000);
    expect((await home.read()).latest).toEqual([]);
  });
});
