import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, mongo, Types } from 'mongoose';

import {
  type AdminFlyerSizeDto,
  type CreateFlyerSizeDto,
  type FlyerSizeDto,
  type FlyerSizeFilter,
  type UpdateFlyerSizeDto,
  flyerSizeGroup,
  flyerSizeLabel,
  normalizeFlyerSize,
} from '@kinowki/shared';

import { CatalogWrites, type WriteSession } from '../catalog-write/catalog-writes';
import { FlyerMetadataService } from '../catalog-write/flyer-metadata.service';
import { checkRevision } from '../catalog-write/revision';
import { Flyer } from '../flyer/flyer.schema';
import { withStringId } from '../utils/string-id';
import { FlyerSizeDirectory } from './flyer-size-directory';
import { sizeCollection, sizeFields, type SizeRow } from './flyer-size.store';

function format(input: CreateFlyerSizeDto, _id: Types.ObjectId, revision: number): SizeRow {
  const dimensions = normalizeFlyerSize(input.width, input.height);
  return { _id, isDefault: false, ...dimensions, ...(input.name && { name: input.name }), revision };
}

@Injectable()
export class FlyerSizeService {
  constructor(
    private readonly directory: FlyerSizeDirectory,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>,
    private readonly metadata: FlyerMetadataService,
    private readonly writes: CatalogWrites
  ) {}

  private get sizes() {
    return sizeCollection(this.flyers.db);
  }

  list() {
    return this.directory.list();
  }

  async filter(filter: FlyerSizeFilter) {
    if (filter === 'unknown') return null;
    if (filter !== 'a6' && filter !== 'smaller' && filter !== 'larger') return new Types.ObjectId(filter);
    const sizes = await this.list();
    return {
      $in: sizes
        .filter(({ width, height }) => flyerSizeGroup(width, height) === filter)
        .map(({ _id }) => new Types.ObjectId(_id)),
    };
  }

  async withCounts(): Promise<AdminFlyerSizeDto[]> {
    const [sizes, counts] = await Promise.all([
      this.directory.read(),
      this.flyers
        .aggregate<{ _id: Types.ObjectId; count: number }>([
          { $match: { size: { $ne: null } } },
          { $group: { _id: '$size', count: { $sum: 1 } } },
        ])
        .exec(),
    ]);
    const usage = new Map(counts.map(({ _id, count }) => [String(_id), count]));
    return sizes.map((size) => ({ ...size, count: usage.get(size._id) ?? 0 }));
  }

  private async write(work: (session: WriteSession) => Promise<FlyerSizeDto>) {
    try {
      return await this.writes.run(work);
    } catch (error) {
      if (error instanceof mongo.MongoServerError && error.code === 11000)
        throw new ConflictException('Rozmiar o takich wymiarach lub nazwie już istnieje.');
      throw error;
    } finally {
      this.directory.invalidate();
    }
  }

  private async editable(_id: Types.ObjectId, revision: number, session: WriteSession) {
    const current = await this.sizes.findOne({ _id }, { session, projection: sizeFields });
    if (!current) throw new NotFoundException();
    if (current.isDefault) throw new ConflictException('A6 jest rozmiarem bazowym i nie można go zmienić ani usunąć.');
    checkRevision(current, revision);
    return current;
  }

  create(input: CreateFlyerSizeDto) {
    return this.write(async (session) => {
      const size = format(input, new Types.ObjectId(), 0);
      await this.sizes.insertOne(size, { session });
      return withStringId(size);
    });
  }

  update(id: string, input: UpdateFlyerSizeDto) {
    const _id = new Types.ObjectId(id);
    return this.write(async (session) => {
      const { revision } = input;
      const before = await this.editable(_id, revision, session);
      const size = format({ name: before.name, ...input }, _id, revision + 1);
      const updates =
        flyerSizeLabel(before) === flyerSizeLabel(size)
          ? []
          : await this.metadata.prepareSize(withStringId(size), session);
      const result = await this.sizes.replaceOne({ _id, revision }, size, { session });
      if (!result.matchedCount) throw new ConflictException('Rozmiar został zmieniony. Odśwież listę.');
      await this.metadata.apply(updates, session);
      return withStringId(size);
    });
  }

  delete(id: string, revision: number) {
    const _id = new Types.ObjectId(id);
    return this.write(async (session) => {
      const size = await this.editable(_id, revision, session);
      if (await this.flyers.exists({ size: _id }).setOptions({ session }).exec())
        throw new ConflictException('Nie można usunąć rozmiaru przypisanego do ulotek.');
      const result = await this.sizes.deleteOne({ _id, revision }, { session });
      if (!result.deletedCount) throw new ConflictException('Rozmiar został zmieniony. Odśwież listę.');
      return withStringId(size);
    });
  }
}
