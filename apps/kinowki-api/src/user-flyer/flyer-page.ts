import type { PipelineStage } from 'mongoose';
import { catalogFields } from '../flyer/catalog-fields';
import { releaseLink } from '../release/release-link';
import { flyerStatuses } from './flyer-statuses';

// Count and paginate the exact same matches. Only hydrate the requested page.
export function flyerPage(first: number, rows: number, userId?: string): PipelineStage[] {
  return [
    {
      $facet: {
        count: [{ $count: 'total' }],
        data: [
          { $sort: { flyerName: -1, _id: 1 } },
          { $skip: first },
          { $limit: rows },
          { $lookup: { from: 'flyers', localField: 'flyer', foreignField: '_id', as: 'flyer' } },
          { $unwind: '$flyer' },
          { $replaceWith: '$flyer' },
          { $project: catalogFields },
          ...flyerStatuses(userId),
          { $lookup: { from: 'tags', localField: 'tags', foreignField: '_id', as: 'tags' } },
          {
            $lookup: {
              from: 'releases',
              localField: 'releases',
              foreignField: '_id',
              pipeline: [{ $sort: { date: 1, _id: 1 } }, ...releaseLink],
              as: 'releases',
            },
          },
        ],
      },
    },
    { $project: { data: 1, totalRecords: { $ifNull: [{ $arrayElemAt: ['$count.total', 0] }, 0] } } },
  ];
}
