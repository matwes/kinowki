import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';

import { type DistributorStatsDto, recentReleaseLimit } from '@kinowki/shared';
import type { WriteSession } from '../catalog-write/catalog-writes';
import { Release } from '../release/release.schema';
import { Distributor } from './distributor.schema';

type Id = Types.ObjectId | string;
type StatsRow = Pick<DistributorStatsDto, 'releasesCount' | 'pastReleasesCount' | 'pastReleasesWithFlyersCount'> & {
  _id: Types.ObjectId;
  first: string;
  last: string;
  recent: number[];
};

export function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

function percentage(count: number, total: number) {
  return total ? Math.floor((count / total) * 100) : 0;
}

function stats(row?: StatsRow): DistributorStatsDto {
  const recent = row?.recent ?? [];
  const pastReleasesCount = row?.pastReleasesCount ?? 0;
  const pastReleasesWithFlyersCount = row?.pastReleasesWithFlyersCount ?? 0;
  return {
    releasesCount: row?.releasesCount ?? 0,
    pastReleasesCount,
    pastReleasesWithFlyersCount,
    pastReleasesWithFlyersPercent: percentage(pastReleasesWithFlyersCount, pastReleasesCount),
    flyerProbability: percentage(
      recent.reduce((sum, value) => sum + value, 0),
      recent.length
    ),
    firstYear: row ? Number(row.first.slice(0, 4)) : null,
    lastYear: row ? Number(row.last.slice(0, 4)) : null,
  };
}

@Injectable()
export class DistributorStatsService {
  constructor(
    @InjectModel(Release.name) private readonly releases: Model<Release>,
    @InjectModel(Distributor.name) private readonly distributors: Model<Distributor>
  ) {}

  async forFlyer(releaseIds: readonly Id[], session: WriteSession) {
    if (!releaseIds.length) return;
    const today = todayUtc();
    // Future releases cannot affect either percentage until the daily rollover.
    const ids = await this.releases
      .distinct('distributors', { _id: { $in: releaseIds }, date: { $lt: today } })
      .setOptions({ session })
      .exec();
    await this.refresh(ids, session, today);
  }

  async rollover(before: string | undefined, today: string, session: WriteSession) {
    // ISO dates with an unknown day (YYYY-MM-00) become past on the first of that month.
    const ids = before
      ? await this.releases
          .distinct('distributors', { date: { $gte: before, $lt: today } })
          .setOptions({ session })
          .exec()
      : await this.distributors.distinct<'_id', Types.ObjectId>('_id').setOptions({ session }).exec();
    await this.refresh(ids, session, today);
    return ids.length;
  }

  async refresh(distributorIds: readonly Id[], session: WriteSession, today = todayUtc()) {
    if (!distributorIds.length) return;
    const ids = [...new Set(distributorIds.map((id) => String(id).toLowerCase()))].map((id) => new Types.ObjectId(id));
    const rows = await this.releases
      .aggregate<StatsRow>([
        { $match: { distributors: { $in: ids } } },
        {
          $project: {
            date: 1,
            past: { $lt: ['$date', today] },
            distributors: { $setIntersection: ['$distributors', ids] },
          },
        },
        { $sort: { date: -1, _id: -1 } },
        // Check each release once, even when it has several distributors or flyers.
        {
          $lookup: {
            from: 'flyers',
            localField: '_id',
            foreignField: 'releases',
            pipeline: [{ $limit: 1 }, { $project: { _id: 1 } }],
            as: 'flyers',
          },
        },
        { $set: { hasFlyer: { $size: '$flyers' } } },
        { $unwind: '$distributors' },
        {
          $group: {
            _id: '$distributors',
            releasesCount: { $sum: 1 },
            pastReleasesCount: { $sum: { $cond: ['$past', 1, 0] } },
            pastReleasesWithFlyersCount: { $sum: { $cond: ['$past', '$hasFlyer', 0] } },
            recent: { $push: { $cond: ['$past', '$hasFlyer', '$$REMOVE'] } },
            first: { $min: '$date' },
            last: { $max: '$date' },
          },
        },
        { $set: { recent: { $slice: ['$recent', recentReleaseLimit] } } },
      ])
      .option({ session })
      .exec();

    // An absent group means the last release was removed or reassigned.
    const byId = new Map(rows.map((row) => [String(row._id), row]));
    await this.distributors.bulkWrite(
      ids.map((_id) => ({
        updateOne: { filter: { _id }, update: { $set: stats(byId.get(String(_id))) } },
      })),
      { session }
    );
  }
}
