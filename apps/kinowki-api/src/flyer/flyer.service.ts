import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type FilterQuery, Model, type PipelineStage, Types } from 'mongoose';
import type { z } from 'zod';

import type {
  CreateFlyerDto,
  FlyerHighlightDto,
  FlyerWithStatusesDto,
  PageParams,
  StoredFlyerDto,
  UpdateFlyerDto,
} from '@kinowki/shared';

import { CatalogWrites, type WriteSession } from '../catalog-write/catalog-writes';
import { FlyerMetadataService } from '../catalog-write/flyer-metadata.service';
import { requireReferences } from '../catalog-write/reference-ids';
import { DistributorStatsService } from '../distributor/distributor-stats.service';
import { releaseLink } from '../release/release-link';
import { Tag } from '../tag/tag.schema';
import { flyerStatuses } from '../user-flyer/flyer-statuses';
import { UserFlyer } from '../user-flyer/user-flyer.schema';
import { getRegex } from '../utils/regex';
import type { flyerQuery } from '../validation/schemas';
import { Flyer } from './flyer.schema';

// Preserve the editor's ordering of references, including the first release used on the home page.
function orderedLookup(
  field: 'releases' | 'distributors' | 'tags',
  pipeline: PipelineStage.Lookup['$lookup']['pipeline']
): PipelineStage.FacetPipelineStage[] {
  const matching = { $filter: { input: '$matched', as: 'doc', cond: { $eq: ['$$doc._id', '$$id'] } } };
  return [
    { $lookup: { from: field, localField: field, foreignField: '_id', pipeline, as: 'matched' } },
    {
      $set: {
        [field]: {
          $reduce: {
            input: { $ifNull: ['$' + field, []] },
            initialValue: [],
            in: { $let: { vars: { id: '$$this' }, in: { $concatArrays: ['$$value', matching] } } },
          },
        },
      },
    },
    { $unset: 'matched' },
  ];
}

const releaseDetails = orderedLookup('releases', [
  {
    $lookup: {
      from: 'films',
      localField: 'film',
      foreignField: '_id',
      as: 'film',
      pipeline: [{ $project: { title: 1, originalTitle: 1, year: 1, imdb: 1 } }],
    },
  },
  { $set: { film: { $ifNull: [{ $first: '$film' }, null] } } },
  ...orderedLookup('distributors', [{ $project: { name: 1, flyerProbability: 1 } }]),
  { $project: { date: 1, film: 1, distributors: 1, note: 1, releaseType: 1 } },
]);
const tags = orderedLookup('tags', [{ $project: { name: 1 } }]);

@Injectable()
export class FlyerService {
  constructor(
    @InjectModel(Flyer.name) private readonly model: Model<Flyer>,
    @InjectModel(UserFlyer.name) private readonly statuses: Model<UserFlyer>,
    @InjectModel(Tag.name) private readonly tags: Model<Tag>,
    private readonly stats: DistributorStatsService,
    private readonly metadata: FlyerMetadataService,
    private readonly writes: CatalogWrites
  ) {}

  get(id: string) {
    return this.model
      .findById(id)
      .lean<StoredFlyerDto>()
      .orFail(() => new NotFoundException())
      .exec();
  }

  private checkTags(ids: string[] | undefined, session: WriteSession) {
    return requireReferences(
      this.tags,
      ids ?? [],
      session,
      'Jeden z wybranych tagów już nie istnieje. Odśwież stronę i popraw listę tagów.'
    );
  }

  create(input: CreateFlyerDto) {
    return this.writes.run(async (session) => {
      await this.checkTags(input.tags, session);
      const metadata = await this.metadata.forNewFlyer(input, session);
      const saved = await new this.model({ ...input, ...metadata }).save({ session });
      await this.stats.forFlyer(saved.releases, session);
      return saved.toObject<StoredFlyerDto>();
    });
  }

  update(id: string | Types.ObjectId, input: Omit<UpdateFlyerDto, '_id'>) {
    return this.writes.run(async (session) => {
      await this.checkTags(input.tags, session);
      const attributes = { ...input };
      delete attributes.releases;
      const update = await this.metadata.forEdit(id, input, session);
      const saved = await this.model
        .findByIdAndUpdate(
          id,
          { $set: { ...attributes, ...update.fields } },
          { new: true, runValidators: true, session }
        )
        .lean<StoredFlyerDto>()
        .exec();
      if (!saved) throw new NotFoundException('Nie znaleziono ulotki.');
      await this.metadata.syncNames([update], session);
      await this.stats.forFlyer(update.changedReleases, session);
      return saved;
    });
  }

  delete(id: string | Types.ObjectId) {
    return this.writes.run(async (session) => {
      const deleted = await this.model.findByIdAndDelete(id, { session }).lean<StoredFlyerDto>().exec();
      if (!deleted) throw new NotFoundException('Nie znaleziono ulotki.');
      await this.statuses.deleteMany({ flyer: id }, { session }).exec();
      await this.stats.forFlyer(deleted.releases, session);
      return deleted;
    });
  }

  getHighlights() {
    return this.model
      .aggregate<FlyerHighlightDto>([
        { $match: { highlight: true } },
        { $sort: { createdAt: -1, _id: 1 } },
        ...orderedLookup('releases', releaseLink),
        { $project: { images: { $slice: [{ $ifNull: ['$images', []] }, 1] }, releases: { $slice: ['$releases', 1] } } },
      ])
      .exec();
  }

  async getPage(
    { sort: flyerSort, filterName, flyerKind, flyerType, flyerSize, flyerTags, ...params }: z.infer<typeof flyerQuery>,
    userId?: string
  ) {
    const filters: FilterQuery<Flyer> = {
      ...(filterName ? { filterName: { $regex: getRegex(filterName) } } : {}),
      ...(flyerKind !== undefined ? { kind: flyerKind } : {}),
      ...(flyerType !== undefined ? { type: flyerType } : {}),
      ...(flyerSize !== undefined ? { size: flyerSize } : {}),
      ...(flyerTags ? { tags: flyerTags } : {}),
    };
    const sort: Record<string, 1 | -1> =
      flyerSort === 2
        ? { sortDate: -1, sortName: 1 }
        : flyerSort === 3
        ? { sortName: 1, sortDate: -1 }
        : { createdAt: -1 };
    const [data, totalRecords] = await Promise.all([
      this.getAllWithReleases(params, filters, sort, userId),
      this.model.countDocuments(filters).exec(),
    ]);
    return { data, totalRecords };
  }

  private getAllWithReleases(
    { first, rows }: PageParams,
    filters: FilterQuery<Flyer>,
    sort: Record<string, 1 | -1>,
    userId?: string
  ) {
    // Mongoose does not cast IDs in aggregation stages.
    const match = filters.tags ? { ...filters, tags: new Types.ObjectId(filters.tags) } : filters;
    return this.model
      .aggregate<FlyerWithStatusesDto>([
        { $match: match },
        { $sort: { ...sort, _id: 1 } },
        { $skip: first },
        { $limit: rows },
        ...tags,
        ...releaseDetails,
        ...flyerStatuses(userId),
      ])
      .collation({ locale: 'pl', strength: 1 })
      .exec();
  }
}
