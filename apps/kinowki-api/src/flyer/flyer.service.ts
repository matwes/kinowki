import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type FilterQuery, Model, type PipelineStage, Types } from 'mongoose';

import type {
  CreateFlyerDto,
  FlyerHighlightDto,
  FlyerWithStatusesDto,
  PageParams,
  StoredFlyerDto,
  UpdateFlyerDto,
} from '@kinowki/shared';

import { releaseLink } from '../release/release-link';
import { flyerStatuses } from '../user-flyer/flyer-statuses';
import { CrudService } from '../utils';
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
export class FlyerService extends CrudService<Flyer, StoredFlyerDto, CreateFlyerDto, UpdateFlyerDto> {
  name = 'flyer';
  sortKey = '_id';

  constructor(@InjectModel(Flyer.name) model: Model<Flyer>) {
    super(model);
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

  getAllWithReleases(
    { first, rows }: PageParams,
    filters: FilterQuery<Flyer>,
    sort: Record<string, 1 | -1> | undefined,
    userId?: string
  ) {
    // Mongoose does not cast IDs in aggregation stages.
    const match = filters.tags ? { ...filters, tags: new Types.ObjectId(filters.tags) } : filters;
    return this.model
      .aggregate<FlyerWithStatusesDto>([
        { $match: match },
        { $sort: { ...(sort ?? { createdAt: -1 }), _id: 1 } },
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
