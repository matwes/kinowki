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

// Only the signed-in user may receive their own status, including the private note.
function visibleStatus(userId?: string) {
  const summary = { user: '$user', status: '$status' };
  if (!userId) return summary;
  return {
    $cond: [{ $eq: ['$user', new Types.ObjectId(userId)] }, { ...summary, _id: '$_id', note: '$note' }, summary],
  };
}

function statusFields(userId?: string) {
  return {
    ...publicStatuses,
    userFlyer: userId
      ? { $first: { $filter: { input: '$statuses', cond: { $eq: ['$$this.user', new Types.ObjectId(userId)] } } } }
      : '$$REMOVE',
  };
}

export function flyerStatuses(userId?: string): PipelineStage.FacetPipelineStage[] {
  return [
    {
      $lookup: {
        from: 'userflyers',
        localField: '_id',
        foreignField: 'flyer',
        as: 'statuses',
        pipeline: [{ $replaceWith: visibleStatus(userId) }],
      },
    },
    { $set: statusFields(userId) },
    { $unset: 'statuses' },
  ];
}

export function groupedFlyerStatuses(localField: string, userId: string): PipelineStage.Lookup {
  return {
    $lookup: {
      from: 'userflyers',
      localField,
      foreignField: 'flyer',
      as: 'statuses',
      pipeline: [
        { $group: { _id: '$flyer', statuses: { $push: visibleStatus(userId) } } },
        { $project: statusFields(userId) },
      ],
    },
  };
}
