import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import type { z } from 'zod';

import type { CreateDistributorDto, DistributorDto, UpdateDistributorDto } from '@kinowki/shared';

import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Release } from '../release/release.schema';
import { namedPage } from '../utils/named-page';
import { getRegex } from '../utils/regex';
import type { distributorQuery } from '../validation/schemas';
import { Distributor } from './distributor.schema';

@Injectable()
export class DistributorService {
  constructor(
    @InjectModel(Distributor.name) private readonly model: Model<Distributor>,
    @InjectModel(Release.name) private readonly releases: Model<Release>,
    private readonly writes: CatalogWrites
  ) {}

  get(id: string) {
    return this.model
      .findById(id)
      .lean<DistributorDto>()
      .orFail(() => new NotFoundException())
      .exec();
  }

  getPage({ name, ...page }: z.infer<typeof distributorQuery>) {
    return namedPage(this.model, page, name ? { name: getRegex(name) } : {}, { releasesCount: -1, name: 1 });
  }

  async create(input: CreateDistributorDto) {
    return (await this.model.create(input)).toObject<DistributorDto>();
  }

  update(id: string, input: UpdateDistributorDto) {
    return this.model
      .findByIdAndUpdate(id, { $set: input }, { new: true, runValidators: true })
      .lean<DistributorDto>()
      .orFail(() => new NotFoundException())
      .exec();
  }

  async delete(id: string | Types.ObjectId) {
    const deleted = await this.writes.remove(this.model, id, async (session) => {
      if (await this.releases.exists({ distributors: id }).setOptions({ session }).exec()) {
        throw new ConflictException('Ten dystrybutor jest przypisany do premier. Najpierw usuń go z tych premier.');
      }
    });
    return deleted.toObject<DistributorDto>();
  }
}
