import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, type Types } from 'mongoose';

import { type PageParams, CreateDistributorDto, DistributorDto, UpdateDistributorDto } from '@kinowki/shared';

import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Release } from '../release/release.schema';
import { CrudService } from '../utils';
import { Distributor } from './distributor.schema';

@Injectable()
export class DistributorService extends CrudService<
  Distributor,
  DistributorDto,
  CreateDistributorDto,
  UpdateDistributorDto
> {
  name = 'distributor';
  sortKey = 'releasesCount';

  constructor(
    @InjectModel(Distributor.name) model: Model<Distributor>,
    @InjectModel(Release.name) private readonly releases: Model<Release>,
    private readonly writes: CatalogWrites
  ) {
    super(model);

    this.sortOrder = -1;
  }

  override async getAll(params?: PageParams, filters?: FilterQuery<Distributor>) {
    let query = this.model.find(filters);

    if (params) {
      query = query.limit(params.rows).skip(params.first);
    }

    const itemData = await query
      .sort({ releasesCount: -1, name: 1, _id: 1 })
      .collation({ locale: 'pl', strength: 1 })
      .lean<DistributorDto[]>()
      .exec();
    if (!itemData) {
      throw new NotFoundException(`${this.name} data not found!`);
    }
    return itemData;
  }

  override async delete(id: string | Types.ObjectId) {
    const deleted = await this.writes.remove(this.model, id, async (session) => {
      if (await this.releases.exists({ distributors: id }).session(session).exec()) {
        throw new ConflictException('Ten dystrybutor jest przypisany do premier. Najpierw usuń go z tych premier.');
      }
    });
    return deleted.toObject<DistributorDto>();
  }
}
