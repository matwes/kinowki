import type { FilterQuery, Model, Types } from 'mongoose';

import type { PageParams } from '@kinowki/shared';

// Tags, groups and distributors share Polish sorting and a stable tie breaker.
export async function namedPage<T extends { name: string }>(
  model: Model<T>,
  { first, rows }: PageParams,
  filters: FilterQuery<T> = {},
  sort: Record<string, 1 | -1> = { name: 1 }
) {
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
  return { data: data.map((row) => ({ ...row, _id: row._id.toString() })), totalRecords };
}
