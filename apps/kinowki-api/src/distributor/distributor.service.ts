import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, PipelineStage, Types } from 'mongoose';

import type { CreateDistributorDto, DistributorDto, DistributorQueryDto, UpdateDistributorDto } from '@kinowki/shared';

import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Release } from '../release/release.schema';
import { toNamedDto, updateNamed } from '../utils/named-page';
import { getRegex } from '../utils/regex';
import { Distributor } from './distributor.schema';

type DistributorRow = Distributor & { _id: Types.ObjectId };
type ActivityRow = DistributorRow & { currentReleases: { _id: Types.ObjectId }[] };

function releaseDates(year: number) {
  // The catalogue uses day 00 when only the month is known.
  return { $gte: `${year}-01-00`, $lt: `${year + 1}-01-00` };
}

function toDistributorDto(row: DistributorRow, isArchived = false): DistributorDto {
  return {
    ...toNamedDto(row),
    logo: row.logo,
    isArchived,
    releasesCount: row.releasesCount ?? 0,
    pastReleasesCount: row.pastReleasesCount ?? 0,
    pastReleasesWithFlyersCount: row.pastReleasesWithFlyersCount ?? 0,
    pastReleasesWithFlyersPercent: row.pastReleasesWithFlyersPercent ?? 0,
    flyerProbability: row.flyerProbability ?? 0,
    firstYear: row.firstYear ?? null,
    lastYear: row.lastYear ?? null,
  };
}

@Injectable()
export class DistributorService {
  constructor(
    @InjectModel(Distributor.name) private readonly model: Model<Distributor>,
    @InjectModel(Release.name) private readonly releases: Model<Release>,
    private readonly writes: CatalogWrites
  ) {}

  async get(id: string): Promise<DistributorDto> {
    const row = await this.model
      .findById(id)
      .lean()
      .orFail(() => new NotFoundException())
      .exec();
    return this.withActivity(row);
  }

  private async withActivity(row: DistributorRow) {
    const year = new Date().getUTCFullYear();
    if (!row.firstYear || row.firstYear >= year || row.lastYear === year) return toDistributorDto(row);
    // A later booking does not imply a release in every intervening year.
    const active =
      row.lastYear && row.lastYear > year
        ? await this.releases.exists({ distributors: row._id, date: releaseDates(year) })
        : false;
    return toDistributorDto(row, !active);
  }

  async getPage({ activity, name, first, rows }: DistributorQueryDto) {
    const year = new Date().getUTCFullYear();
    const current: PipelineStage.Lookup = {
      $lookup: {
        from: this.releases.collection.name,
        localField: '_id',
        foreignField: 'distributors',
        pipeline: [{ $match: { date: releaseDates(year) } }, { $limit: 1 }, { $project: { _id: 1 } }],
        as: 'currentReleases',
      },
    };
    const pipeline: PipelineStage[] = [];
    if (name) pipeline.push({ $match: { name: getRegex(name) } });
    // Without an activity filter only the visible page needs the lookup.
    if (activity) {
      if (activity === 'archive') pipeline.push({ $match: { firstYear: { $lt: year } } });
      pipeline.push(current, { $match: { 'currentReleases.0': { $exists: activity === 'active' } } });
    }
    pipeline.push({
      $facet: {
        count: [{ $count: 'total' }],
        data: [
          { $sort: { releasesCount: -1, name: 1, _id: 1 } },
          { $skip: first },
          { $limit: rows },
          ...(activity ? [] : [current]),
        ],
      },
    });
    const [page] = await this.model
      .aggregate<{ data: ActivityRow[]; count: { total: number }[] }>(pipeline)
      .collation({ locale: 'pl', strength: 1 })
      .exec();
    return {
      data: page.data.map((row) =>
        toDistributorDto(row, !!row.firstYear && row.firstYear < year && !row.currentReleases.length)
      ),
      totalRecords: page.count[0]?.total ?? 0,
    };
  }

  async create(input: CreateDistributorDto): Promise<DistributorDto> {
    return toDistributorDto(await this.model.create(input));
  }

  async update(id: string, input: UpdateDistributorDto): Promise<DistributorDto> {
    const row = await this.writes.run((session) =>
      updateNamed(this.model, id, input.revision, { name: input.name, logo: input.logo }, session)
    );
    return this.withActivity(row);
  }

  async delete(id: string | Types.ObjectId, revision: number): Promise<DistributorDto> {
    const deleted = await this.writes.remove(
      this.model,
      id,
      async (session) => {
        if (await this.releases.exists({ distributors: id }).setOptions({ session }).exec()) {
          throw new ConflictException('Ten dystrybutor jest przypisany do premier. Najpierw usuń go z tych premier.');
        }
      },
      revision
    );
    return toDistributorDto(deleted);
  }
}
