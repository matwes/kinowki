import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';

import type { NamedQueryDto, CreateTagDto, TagDto, UpdateTagDto } from '@kinowki/shared';

import { findByIdOrFail } from '../catalog-read/find-by-id';
import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Flyer } from '../flyer/flyer.schema';
import { namedPage, toNamedDto, updateNamed } from '../utils/named-page';
import { Tag } from './tag.schema';

@Injectable()
export class TagService {
  constructor(
    @InjectModel(Tag.name) private readonly model: Model<Tag>,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>,
    private readonly writes: CatalogWrites
  ) {}

  async get(id: string): Promise<TagDto> {
    return toNamedDto(await findByIdOrFail(this.model, id));
  }

  getPage(page: NamedQueryDto) {
    return namedPage(this.model, page);
  }

  async create(input: CreateTagDto): Promise<TagDto> {
    return toNamedDto(await this.model.create(input));
  }

  async update(id: string, input: UpdateTagDto): Promise<TagDto> {
    const row = await this.writes.run((session) =>
      updateNamed(this.model, id, input.revision, { name: input.name }, session)
    );
    return toNamedDto(row);
  }

  async delete(id: string | Types.ObjectId, revision: number): Promise<TagDto> {
    const deleted = await this.writes.remove(
      this.model,
      id,
      (session) =>
        this.flyers.updateMany({ tags: id }, { $pull: { tags: id }, $inc: { revision: 1 } }, { session }).exec(),
      revision
    );
    return toNamedDto(deleted);
  }
}
