import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';

import type { PageParams, CreateTagDto, TagDto, UpdateTagDto } from '@kinowki/shared';

import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Flyer } from '../flyer/flyer.schema';
import { namedPage } from '../utils/named-page';
import { Tag } from './tag.schema';

@Injectable()
export class TagService {
  constructor(
    @InjectModel(Tag.name) private readonly model: Model<Tag>,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>,
    private readonly writes: CatalogWrites
  ) {}

  get(id: string) {
    return this.model
      .findById(id)
      .lean<TagDto>()
      .orFail(() => new NotFoundException())
      .exec();
  }

  getPage(page: PageParams) {
    return namedPage(this.model, page);
  }

  async create(input: CreateTagDto) {
    return (await this.model.create(input)).toObject<TagDto>();
  }

  update(id: string, input: Omit<UpdateTagDto, '_id'>) {
    return this.model
      .findByIdAndUpdate(id, { $set: input }, { new: true, runValidators: true })
      .lean<TagDto>()
      .orFail(() => new NotFoundException())
      .exec();
  }

  async delete(id: string | Types.ObjectId) {
    const deleted = await this.writes.remove(this.model, id, (session) =>
      this.flyers.updateMany({ tags: id }, { $pull: { tags: id } }, { session }).exec()
    );
    return deleted.toObject<TagDto>();
  }
}
