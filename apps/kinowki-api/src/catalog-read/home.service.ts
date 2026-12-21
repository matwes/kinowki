import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';

import { FlyerOrientation, type HomeCoverDto, type HomeDto } from '@kinowki/shared';

import { todayUtc } from '../distributor/distributor-stats.service';
import { flyerSortFields } from '../flyer/catalog-fields';
import { scan } from '../flyer/scan';
import { FlyerSizeDirectory } from '../flyer-size/flyer-size-directory';
import { releaseLink } from '../release/release-link';
import { mongoDatabase } from '../utils/mongo-database';
import { sortFlyers } from '../utils/sort-flyers';
import type { StoredFlyerRow } from './catalog.types';

const limit = 15;
const cacheMs = 15 * 60_000;
type Candidate = Pick<StoredFlyerRow, '_id' | 'orientation' | keyof typeof flyerSortFields> & { image: string };
type Premiere = Omit<HomeCoverDto, 'image'> & { flyers: Candidate[] };

function posterRank(flyer: Candidate, a6: string | undefined) {
  if (flyer.orientation !== FlyerOrientation.PORTRAIT) return 3;
  if (!a6 || String(flyer.size) !== a6) return 2;
  return flyer.type === 1 ? 0 : 1;
}

// Blank sides may precede the first scan. Keep only the display path in the response.
const coverStages = [
  {
    $set: {
      cover: {
        $first: {
          $filter: {
            input: '$images',
            as: 'side',
            cond: {
              $and: [
                { $eq: [{ $type: '$$side.original' }, scan.$type] },
                { $not: [{ $in: ['$$side.original', scan.$nin] }] },
              ],
            },
          },
        },
      },
    },
  },
  { $match: { cover: { $exists: true, $ne: null } } },
  { $set: { image: { $cond: [{ $gt: ['$cover.thumbnail', ''] }, '$cover.thumbnail', '$cover.original'] } } },
];

@Injectable()
export class HomeService {
  private cache?: { day: string; expires: number; request: Promise<HomeDto> };

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly sizes: FlyerSizeDirectory
  ) {}

  read() {
    const day = todayUtc();
    if (!this.cache || this.cache.day !== day || this.cache.expires <= Date.now()) {
      const request = this.load(day).catch((error: unknown) => {
        if (this.cache?.request === request) this.cache = undefined;
        throw error;
      });
      this.cache = { day, expires: Date.now() + cacheMs, request };
    }
    return this.cache.request;
  }

  private async load(day: string): Promise<HomeDto> {
    const db = mongoDatabase(this.connection);
    const [premieres, latest, films, flyers, distributors, users] = await Promise.all([
      this.premieres(day),
      this.latest(),
      db.collection('films').countDocuments({}, { hint: '_id_' }),
      db.collection('flyers').countDocuments({}, { hint: '_id_' }),
      db.collection('distributors').countDocuments({}, { hint: '_id_' }),
      db.collection('users').countDocuments({ isActive: true }),
    ]);
    return { premieres, latest, stats: { films, flyers, distributors, users } };
  }

  private async premieres(day: string): Promise<HomeCoverDto[]> {
    const rows = await mongoDatabase(this.connection)
      .collection('releases')
      .aggregate<Premiere>([
        // Use the actual cinema release or reissue, even for a flyer shared with older releases.
        { $match: { date: { $gte: day }, releaseType: { $in: [1, 4] } } },
        {
          $lookup: {
            from: 'flyers',
            localField: '_id',
            foreignField: 'releases',
            as: 'flyers',
            pipeline: [...coverStages, { $project: { ...flyerSortFields, orientation: 1, image: 1 } }],
          },
        },
        { $match: { 'flyers.0': { $exists: true } } },
        { $sort: { date: 1, _id: 1 } },
        { $group: { _id: '$film', date: { $first: '$date' }, flyers: { $first: '$flyers' } } },
        { $lookup: { from: 'films', localField: '_id', foreignField: '_id', as: 'film' } },
        { $unwind: '$film' },
        { $project: { date: 1, filmId: { $toString: '$_id' }, title: '$film.title', flyers: 1 } },
      ])
      .toArray();
    if (!rows.length) return [];

    const upcoming = rows
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'pl') || a.filmId.localeCompare(b.filmId)
      )
      .slice(0, limit);
    const a6 = (await this.sizes.list()).find((size) => size.isDefault)?._id;
    const compare = sortFlyers(await this.sizes.ranksFor(upcoming.flatMap((row) => row.flyers)));
    return upcoming.map(({ filmId, title, date, flyers }) => {
      const [cover] = flyers.sort(
        (a, b) => posterRank(a, a6) - posterRank(b, a6) || compare(a, b) || String(a._id).localeCompare(String(b._id))
      );
      return { filmId, title, date, image: cover.image };
    });
  }

  private latest() {
    return mongoDatabase(this.connection)
      .collection('flyers')
      .aggregate<HomeCoverDto>([
        { $match: { firstScanAt: { $type: 'date' } } },
        { $sort: { firstScanAt: -1, _id: -1 } },
        ...coverStages,
        { $set: { release: { $first: '$releases' } } },
        {
          $lookup: {
            from: 'releases',
            localField: 'release',
            foreignField: '_id',
            as: 'release',
            pipeline: releaseLink,
          },
        },
        { $unwind: '$release' },
        { $match: { 'release.film._id': { $exists: true } } },
        { $limit: limit },
        {
          $project: {
            _id: 0,
            filmId: { $toString: '$release.film._id' },
            title: '$release.film.title',
            image: 1,
            note: { $ifNull: ['$note', '$$REMOVE'] },
            date: { $dateToString: { date: '$firstScanAt', format: '%Y-%m-%d', timezone: 'Europe/Warsaw' } },
          },
        },
      ])
      .toArray();
  }
}
