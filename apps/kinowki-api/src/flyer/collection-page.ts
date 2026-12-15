import type { PipelineStage } from 'mongoose';

import { collectionPageSize, type CollectionQueryDto } from '@kinowki/shared';

import { groupedFlyerStatuses } from '../user-flyer/flyer-statuses';
import { catalogFields } from './catalog-fields';

export function collectionPage({ year, first }: CollectionQueryDto, userId: string): PipelineStage[] {
  return [
    // sortDate is the earliest release. Day 00 means the exact day is unknown.
    { $match: { sortDate: { $gte: year + '-01-00', $lte: year + '-12-31' } } },
    {
      $facet: {
        count: [{ $count: 'total' }],
        data: [
          { $sort: { sortDate: 1, _id: 1 } },
          { $skip: first },
          { $limit: collectionPageSize },
          { $project: { ...catalogFields, filterName: 1 } },
        ],
      },
    },
    { $project: { data: 1, totalRecords: { $ifNull: [{ $first: '$count.total' }, 0] } } },
    // Join each collection once for the page instead of once per flyer.
    {
      $lookup: {
        from: 'releases',
        localField: 'data.releases',
        foreignField: '_id',
        pipeline: [{ $project: { date: 1, film: 1 } }],
        as: 'releases',
      },
    },
    {
      $lookup: {
        from: 'films',
        localField: 'releases.film',
        foreignField: '_id',
        pipeline: [{ $project: { title: 1 } }],
        as: 'films',
      },
    },
    {
      $lookup: {
        from: 'tags',
        localField: 'data.tags',
        foreignField: '_id',
        pipeline: [{ $project: { name: 1 } }],
        as: 'tags',
      },
    },
    groupedFlyerStatuses('data._id', userId),
  ];
}
