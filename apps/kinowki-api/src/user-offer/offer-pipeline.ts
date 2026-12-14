import type { PipelineStage, Types } from 'mongoose';

import { UserFlyerFilter, UserFlyerStatus } from '@kinowki/shared';

const { TRADE, WANT } = UserFlyerStatus;
type OfferStatus = UserFlyerStatus.TRADE | UserFlyerStatus.WANT;

// Collect IDs once per direction. The unique (user, flyer) index makes each match count once.
function matches(status: OfferStatus, otherUser?: Types.ObjectId): PipelineStage.FacetPipelineStage[] {
  const opposite = status === TRADE ? WANT : TRADE;
  return [
    { $match: { status } },
    { $group: { _id: null, ids: { $push: '$flyer' } } },
    {
      $lookup: {
        from: 'userflyers',
        localField: 'ids',
        foreignField: 'flyer',
        pipeline: otherUser
          ? [{ $match: { status: opposite, user: otherUser } }, { $project: { flyer: 1, flyerName: 1 } }]
          : [{ $match: { status: opposite } }, { $group: { _id: '$user', count: { $sum: 1 } } }],
        as: 'matches',
      },
    },
    { $unwind: '$matches' },
    { $replaceWith: '$matches' },
  ];
}

export function offerCounts(user: Types.ObjectId): PipelineStage[] {
  return [
    { $match: { user, status: { $in: [TRADE, WANT] } } },
    { $project: { _id: 0, flyer: 1, status: 1 } },
    { $facet: { trade: matches(TRADE), want: matches(WANT) } },
    // The existing API includes explicit zeros even for users with no matches.
    {
      $lookup: {
        from: 'users',
        pipeline: [{ $match: { _id: { $ne: user }, isActive: true } }, { $project: { _id: 1 } }],
        as: 'others',
      },
    },
  ];
}

export function matchedStatuses(
  state: UserFlyerFilter.TRADE_MATCH | UserFlyerFilter.WANT_MATCH,
  user: Types.ObjectId,
  selectedUser: Types.ObjectId
): PipelineStage[] {
  // The filter refers to the selected collector. Start from the opposite side.
  const myStatus = state === UserFlyerFilter.TRADE_MATCH ? WANT : TRADE;
  return [{ $match: { user } }, ...matches(myStatus, selectedUser)];
}
