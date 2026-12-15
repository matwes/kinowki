import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';

import type { NamedQueryDto, CreateDistributorDto, DistributorDto, UpdateDistributorDto } from '@kinowki/shared';

import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Release } from '../release/release.schema';
import { namedPage, rename, toNamedDto } from '../utils/named-page';
import { Distributor } from './distributor.schema';

function toDistributorDto(row: Distributor & { _id: Types.ObjectId }): DistributorDto {
  return {
    ...toNamedDto(row),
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

  getPage(page: NamedQueryDto) {
    return namedPage(this.model, page, toDistributorDto, { releasesCount: -1, name: 1 });
  }

  async create(input: CreateDistributorDto): Promise<DistributorDto> {
    return toDistributorDto(await this.model.create(input));
  }

  async update(id: string, input: UpdateDistributorDto): Promise<DistributorDto> {
    const row = await this.writes.run((session) => rename(this.model, id, input, session));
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
