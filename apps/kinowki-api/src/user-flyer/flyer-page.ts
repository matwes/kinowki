import type { PipelineStage } from 'mongoose';
import { exchangeFields } from '../flyer/catalog-fields';
import { releaseLink } from '../release/release-link';
import { pageFacet } from '../utils/page-facet';
import { flyerStatuses } from './flyer-statuses';

// Count and paginate the exact same matches. Only hydrate the requested page.
export function flyerPage(first: number, rows: number, userId?: string): PipelineStage[] {
  return pageFacet([
    { $sort: { flyerName: -1, _id: 1 } },
    { $skip: first },
    { $limit: rows },
    { $lookup: { from: 'flyers', localField: 'flyer', foreignField: '_id', as: 'flyer' } },
    { $unwind: '$flyer' },
    { $replaceWith: '$flyer' },
    { $project: exchangeFields },
    ...flyerStatuses(userId),
    {
      $lookup: {
        from: 'releases',
        localField: 'releases',
        foreignField: '_id',
        pipeline: [{ $sort: { date: 1, _id: 1 } }, ...releaseLink],
        as: 'releases',
      },
    },
  ]);
}
