import type { ClientSession, Model, Types } from 'mongoose';

import type { NamedQueryDto } from '@kinowki/shared';

import { atRevision, missingOrChanged } from '../catalog-write/revision';
import { getRegex } from './regex';

export function toNamedDto({ _id, name, revision }: { _id: Types.ObjectId; name: string; revision?: number }) {
  return { _id: _id.toString(), name, revision: revision ?? 0 };
}

export async function rename<T extends { name: string }>(
  model: Model<T>,
  id: string,
  { name, revision }: { name: string; revision: number },
  session?: ClientSession
) {
  const row = await model
    .findOneAndUpdate(
      atRevision(id, revision),
      { $set: { name }, $inc: { revision: 1 } },
      { new: true, runValidators: true, session }
    )
    .lean<T & { _id: Types.ObjectId }>()
    .exec();
  return row ?? missingOrChanged(model, id, session);
}

// Tags, groups and distributors share Polish sorting and a stable tie breaker.
export async function namedPage<T extends { name: string }, Dto>(
  model: Model<T>,
  { name, first, rows }: NamedQueryDto,
  toDto: (row: T & { _id: Types.ObjectId }) => Dto,
  sort: Record<string, 1 | -1> = { name: 1 }
) {
  const filters = name ? { name: getRegex(name) } : {};
  const [data, totalRecords] = await Promise.all([
    model
      .find(filters)
      .sort({ ...sort, _id: 1 })
      .collation({ locale: 'pl', strength: 1 })
      .skip(first)
      .limit(rows)
      .lean<(T & { _id: Types.ObjectId })[]>()
      .exec(),
    model.countDocuments(filters).exec(),
  ]);
  return { data: data.map(toDto), totalRecords };
}
