import type { Model, Types } from 'mongoose';

import type { NamedQueryDto } from '@kinowki/shared';

import { getRegex } from './regex';

// Tags, groups and distributors share Polish sorting and a stable tie breaker.
export async function namedPage<T extends { name: string }>(
  model: Model<T>,
  { name, first, rows }: NamedQueryDto,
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
  return { data: data.map((row) => ({ ...row, _id: row._id.toString() })), totalRecords };
}
