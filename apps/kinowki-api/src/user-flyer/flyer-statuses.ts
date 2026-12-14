import { type PipelineStage, Types } from 'mongoose';

import { UserFlyerStatus } from '@kinowki/shared';

function owners(status: UserFlyerStatus) {
  return {
    $map: {
      input: { $filter: { input: '$statuses', cond: { $eq: ['$$this.status', status] } } },
      in: '$$this.user',
    },
  };
}

export const publicStatuses = {
  have: owners(UserFlyerStatus.HAVE),
  trade: owners(UserFlyerStatus.TRADE),
  want: owners(UserFlyerStatus.WANT),
};

// Only the signed-in user may receive their complete status, including the private note.
export function flyerStatuses(userId?: string): PipelineStage.FacetPipelineStage[] {
  const mine = userId ? { $eq: ['$user', new Types.ObjectId(userId)] } : false;
  return [
    {
      $lookup: {
        from: 'userflyers',
        localField: '_id',
        foreignField: 'flyer',
        as: 'statuses',
        pipeline: [
          {
            $replaceWith: {
              $cond: [
                mine,
                {
                  _id: '$_id',
                  user: '$user',
                  status: '$status',
                  flyer: '$flyer',
                  flyerName: '$flyerName',
                  note: '$note',
                },
                { user: '$user', status: '$status' },
              ],
            },
          },
        ],
      },
    },
    {
      $set: {
        ...publicStatuses,
        userFlyer: userId
          ? { $first: { $filter: { input: '$statuses', cond: { $eq: ['$$this.user', new Types.ObjectId(userId)] } } } }
          : '$$REMOVE',
      },
    },
    { $unset: 'statuses' },
  ];
}
