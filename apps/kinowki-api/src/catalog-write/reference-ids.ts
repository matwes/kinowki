import { ConflictException } from '@nestjs/common';
import type { Model, Types } from 'mongoose';
import type { WriteSession } from './catalog-writes';

// A form opened before a deletion must not restore dangling references.
export async function requireReferences<T>(
  model: Model<T>,
  ids: readonly string[],
  session: WriteSession,
  message: string
) {
  if (!ids.length) return;
  const unique = [...new Set(ids.map((id) => id.toLowerCase()))];
  const count = await model
    .countDocuments({ _id: { $in: unique } })
    .setOptions({ session })
    .exec();
  if (count !== unique.length) throw new ConflictException(message);
}

export function sameIds(a: Types.ObjectId[], b: string[]) {
  return a.length === b.length && a.every((value, index) => value.equals(b[index]));
}

// Order affects presentation, but only membership affects film and distributor statistics.
export function changedIds(before: readonly Types.ObjectId[], after: readonly (string | Types.ObjectId)[]) {
  const previous = new Set(before.map(String));
  const next = new Set(after.map((id) => String(id).toLowerCase()));
  const changed: string[] = [];
  for (const id of previous) if (!next.has(id)) changed.push(id);
  for (const id of next) if (!previous.has(id)) changed.push(id);
  return changed;
}
