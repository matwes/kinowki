import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, type Types } from 'mongoose';

import { CreateTagDto, TagDto, UpdateTagDto } from '@kinowki/shared';
import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Flyer } from '../flyer/flyer.schema';
import { CrudService } from '../utils';
import { Tag } from './tag.schema';

@Injectable()
export class TagService extends CrudService<Tag, TagDto, CreateTagDto, UpdateTagDto> {
  name = 'tag';
  sortKey = 'name';

  constructor(
    @InjectModel(Tag.name) model: Model<Tag>,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>,
    private readonly writes: CatalogWrites
  ) {
    super(model);
  }

  override async delete(id: string | Types.ObjectId) {
    const deleted = await this.writes.remove(this.model, id, (session) =>
      this.flyers.updateMany({ tags: id }, { $pull: { tags: id } }, { session }).exec()
    );
    return deleted.toObject<TagDto>();
  }
}
