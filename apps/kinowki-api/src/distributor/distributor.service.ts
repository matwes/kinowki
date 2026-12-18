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

function toDistributorDto(row: DistributorRow, year = new Date().getUTCFullYear()): DistributorDto {
  return {
    ...toNamedDto(row),
    logo: row.logo,
    isArchived: row.lastYear != null && row.lastYear < year,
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
    return toDistributorDto(row);
  }

  async getPage({ activity, name, first, rows }: DistributorQueryDto) {
    const year = new Date().getUTCFullYear();
    const pipeline: PipelineStage[] = [];
    if (name) pipeline.push({ $match: { name: getRegex(name) } });
    // The last known release includes future dates. Neither numeric range matches a missing year.
    if (activity) {
      pipeline.push({ $match: { lastYear: activity === 'active' ? { $gte: year } : { $lt: year } } });
    }
    pipeline.push({
      $facet: {
        count: [{ $count: 'total' }],
        data: [{ $sort: { releasesCount: -1, name: 1, _id: 1 } }, { $skip: first }, { $limit: rows }],
      },
    });
    const [page] = await this.model
      .aggregate<{ data: DistributorRow[]; count: { total: number }[] }>(pipeline)
      .collation({ locale: 'pl', strength: 1 })
      .exec();
    return {
      data: page.data.map((row) => toDistributorDto(row, year)),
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
    return toDistributorDto(row);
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
