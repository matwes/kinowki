import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type FilterQuery, Model, type PipelineStage, Types } from 'mongoose';

import type { CollectionQueryDto, CreateFlyerDto, FlyerQueryDto, PageParams, UpdateFlyerDto } from '@kinowki/shared';

import {
  toCollectionPage,
  toFlyerDetails,
  toFlyerEdit,
  toFlyerPassport,
  toStoredFlyer,
} from '../catalog-read/catalog-dto';
import type { CollectionPageRow, FlyerDetailsRow, FlyerEditRow, FlyerPassportRow } from '../catalog-read/catalog.types';
import { CatalogWrites, type WriteSession } from '../catalog-write/catalog-writes';
import { refreshFilmFlyerCounts } from '../catalog-write/film-flyer-counts';
import { FlyerMetadataService } from '../catalog-write/flyer-metadata.service';
import { atRevision, missingOrChanged } from '../catalog-write/revision';
import { requireReferences } from '../catalog-write/reference-ids';
import { DistributorStatsService, todayUtc } from '../distributor/distributor-stats.service';
import { filmSummaryFields } from '../film/film-dto';
import { FlyerSizeService } from '../flyer-size/flyer-size.service';
import { Release } from '../release/release.schema';
import { Tag } from '../tag/tag.schema';
import { flyerStatuses } from '../user-flyer/flyer-statuses';
import { UserFlyer } from '../user-flyer/user-flyer.schema';
import { getRegex } from '../utils/regex';
import { largeFields, passportFields } from './catalog-fields';
import { collectionPage } from './collection-page';
import { Flyer } from './flyer.schema';
import { hasScan } from './scan';

// Preserve the editor's ordering of references, including the first release.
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
      pipeline: [{ $project: filmSummaryFields }],
    },
  },
  { $set: { film: { $ifNull: [{ $first: '$film' }, null] } } },
  ...orderedLookup('distributors', [{ $project: { name: 1, logo: 1 } }]),
  { $project: { date: 1, film: 1, distributors: 1, note: 1, releaseType: 1 } },
]);
const flyerDetails = [...orderedLookup('tags', [{ $project: { name: 1 } }]), ...releaseDetails];

@Injectable()
export class FlyerService {
  constructor(
    @InjectModel(Flyer.name) private readonly model: Model<Flyer>,
    @InjectModel(UserFlyer.name) private readonly statuses: Model<UserFlyer>,
    @InjectModel(Release.name) private readonly releases: Model<Release>,
    @InjectModel(Tag.name) private readonly tags: Model<Tag>,
    private readonly sizes: FlyerSizeService,
    private readonly stats: DistributorStatsService,
    private readonly metadata: FlyerMetadataService,
    private readonly writes: CatalogWrites
  ) {}

  private async refreshStats(releaseIds: readonly (string | Types.ObjectId)[], session: WriteSession) {
    if (!releaseIds.length) return;
    const releases = await this.releases
      .find({ _id: { $in: releaseIds } }, { film: 1, distributors: 1, date: 1 })
      .setOptions({ session })
      .lean()
      .exec();
    await refreshFilmFlyerCounts(
      this.model.db,
      releases.map((row) => row.film),
      session
    );
    // Future releases contribute to film counts immediately, but not to distributor percentages.
    const today = todayUtc();
    const distributors = releases.flatMap((row) => (row.date < today ? row.distributors : []));
    await this.stats.refresh(distributors, session, today);
  }

  async get(id: string) {
    const row = await this.model
      .findById(id)
      .lean()
      .orFail(() => new NotFoundException())
      .exec();
    return toStoredFlyer(row);
  }

  async getPassport(id: string) {
    return toFlyerPassport(await this.getDetails<FlyerPassportRow>(id, passportFields));
  }

  async getForEdit(id: string) {
    return toFlyerEdit(await this.getDetails<FlyerEditRow>(id, largeFields));
  }

  private async getDetails<T>(id: string, fields: typeof passportFields) {
    const [row] = await this.model
      .aggregate<T>([{ $match: { _id: new Types.ObjectId(id) } }, { $project: fields }, ...flyerDetails])
      .exec();
    if (!row) throw new NotFoundException();
    return row;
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
      const firstScanAt = hasScan(input.images) ? new Date() : undefined;
      const saved = await new this.model({ ...input, ...metadata, firstScanAt }).save({ session });
      await this.refreshStats(saved.releases, session);
      return toStoredFlyer(saved.toObject());
    });
  }

  update(id: string | Types.ObjectId, { revision, ...input }: UpdateFlyerDto) {
    return this.writes.run(async (session) => {
      await this.checkTags(input.tags, session);
      const attributes = { ...input };
      delete attributes.releases;
      const update = await this.metadata.forEdit(id, input, session);
      const saved = await this.model
        .findOneAndUpdate(
          atRevision(id, revision),
          { $set: { ...attributes, ...update.fields }, $inc: { revision: 1 } },
          { new: true, runValidators: true, session }
        )
        .lean()
        .exec();
      if (!saved) return missingOrChanged(this.model, id, session);
      await this.metadata.syncNames([update], session);
      await this.refreshStats(update.changedReleases, session);
      return toStoredFlyer(saved);
    });
  }

  delete(id: string | Types.ObjectId, revision: number) {
    return this.writes.run(async (session) => {
      const deleted = await this.model.findOneAndDelete(atRevision(id, revision), { session }).lean().exec();
      if (!deleted) return missingOrChanged(this.model, id, session);
      await this.statuses.deleteMany({ flyer: id }, { session }).exec();
      await this.refreshStats(deleted.releases, session);
      return toStoredFlyer(deleted);
    });
  }

  async getCollection(query: CollectionQueryDto, userId: string) {
    const [page] = await this.model.aggregate<CollectionPageRow>(collectionPage(query, userId)).exec();
    return toCollectionPage(page);
  }

  async getPage(
    { sort: flyerSort, filterName, flyerKind, flyerType, flyerSize, flyerTags, ...params }: FlyerQueryDto,
    userId?: string
  ) {
    const filters: FilterQuery<Flyer> = {
      ...(filterName ? { filterName: { $regex: getRegex(filterName) } } : {}),
      ...(flyerKind !== undefined ? { kind: flyerKind } : {}),
      ...(flyerType !== undefined ? { type: flyerType } : {}),
      ...(flyerSize !== undefined ? { size: await this.sizes.filter(flyerSize) } : {}),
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

  private async getAllWithReleases(
    { first, rows }: PageParams,
    filters: FilterQuery<Flyer>,
    sort: Record<string, 1 | -1>,
    userId?: string
  ) {
    // Mongoose does not cast IDs in aggregation stages.
    const match = filters.tags ? { ...filters, tags: new Types.ObjectId(filters.tags) } : filters;
    const result = await this.model
      .aggregate<FlyerDetailsRow>([
        { $match: match },
        { $sort: { ...sort, _id: 1 } },
        { $skip: first },
        { $limit: rows },
        { $project: largeFields },
        ...flyerDetails,
        ...flyerStatuses(userId),
      ])
      .collation({ locale: 'pl', strength: 1 })
      .exec();
    return result.map(toFlyerDetails);
  }
}
