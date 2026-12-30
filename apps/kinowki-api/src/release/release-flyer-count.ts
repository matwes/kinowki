import type { PipelineStage } from 'mongoose';

// Count via the releases index without loading scans or user statuses.
export const releaseFlyerCount: PipelineStage.FacetPipelineStage[] = [
  {
    $lookup: {
      from: 'flyers',
      localField: '_id',
      foreignField: 'releases',
      pipeline: [{ $count: 'count' }],
      as: 'flyerStats',
    },
  },
  { $set: { flyerCount: { $ifNull: [{ $first: '$flyerStats.count' }, 0] } } },
  { $unset: 'flyerStats' },
];
