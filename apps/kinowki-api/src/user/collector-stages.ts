import type { PipelineStage } from 'mongoose';

import { UserFlyerStatus } from '@kinowki/shared';

// Bind the threshold once per lookup so MongoDB can use { user, activityAt } and stop at the first hit.
export const collectorActivity: PipelineStage.FacetPipelineStage[] = [
  {
    $lookup: {
      from: 'userflyers',
      localField: '_id',
      foreignField: 'user',
      let: {
        since: { $dateSubtract: { startDate: '$$NOW', unit: 'month', amount: 3, timezone: 'Europe/Warsaw' } },
      },
      pipeline: [
        { $match: { $expr: { $gte: ['$activityAt', '$$since'] } } },
        { $limit: 1 },
        { $project: { _id: 0, activityAt: 1 } },
      ],
      as: 'recent',
    },
  },
  { $set: { recentlyActive: { $gt: [{ $size: '$recent' }, 0] } } },
];

type StatusGroup = 'have' | 'trade' | 'want' | 'unwanted';

// Separate equality counts use the existing { user, status, flyer } index.
function countStatus(status: UserFlyerStatus, as: StatusGroup): PipelineStage.Lookup {
  return {
    $lookup: {
      from: 'userflyers',
      localField: '_id',
      foreignField: 'user',
      pipeline: [
        { $match: { status } },
        status === UserFlyerStatus.TRADE
          ? {
              $group: {
                _id: null,
                total: { $sum: 1 },
                collected: { $sum: { $cond: [{ $eq: ['$inCollection', false] }, 0, 1] } },
              },
            }
          : { $count: 'total' },
      ],
      as,
    },
  };
}

function total(group: StatusGroup) {
  return { $ifNull: [{ $first: '$' + group + '.total' }, 0] };
}

export function collectorTotals(totalFlyers?: number): PipelineStage.FacetPipelineStage[] {
  const collectedTrades = { $ifNull: [{ $first: '$trade.collected' }, 0] };
  const haveTotal = { $add: [total('have'), collectedTrades] };
  const marked = { $add: [total('have'), total('trade'), total('want'), total('unwanted')] };
  return [
    countStatus(UserFlyerStatus.HAVE, 'have'),
    countStatus(UserFlyerStatus.TRADE, 'trade'),
    countStatus(UserFlyerStatus.WANT, 'want'),
    ...(totalFlyers !== undefined ? [countStatus(UserFlyerStatus.UNWANTED, 'unwanted')] : []),
    {
      $project: {
        _id: { $toString: '$_id' },
        name: 1,
        email: 1,
        city: 1,
        recentlyActive: 1,
        haveTotal,
        tradeTotal: total('trade'),
        wantTotal: total('want'),
        ...(totalFlyers !== undefined && {
          otherTotals: {
            unwanted: total('unwanted'),
            unmarked: { $max: [0, { $subtract: [totalFlyers, marked] }] },
          },
        }),
      },
    },
  ];
}
