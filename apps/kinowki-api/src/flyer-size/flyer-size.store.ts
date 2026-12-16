import { ConflictException } from '@nestjs/common';
import { type Connection, Types } from 'mongoose';

import { type FlyerSizeDto, flyerSizeLabel } from '@kinowki/shared';

import type { WriteSession } from '../catalog-write/catalog-writes';
import { mongoDatabase } from '../utils/mongo-database';

export type SizeRow = Omit<FlyerSizeDto, '_id'> & { _id: Types.ObjectId };

export function sizeCollection(connection: Connection) {
  return mongoDatabase(connection).collection<SizeRow & { linksVersion?: number }>('flyersizes');
}

export const sizeFields = { _id: 1, width: 1, height: 1, name: 1, revision: 1, isDefault: 1 } as const;

// Catalogue writes use the current transaction, never the public dictionary cache.
export async function sizeLabels(
  connection: Connection,
  ids: readonly (string | Types.ObjectId | null | undefined)[],
  session: WriteSession,
  linking = false
) {
  const unique = [...new Set(ids.filter((id) => id != null).map(String))].map((id) => new Types.ObjectId(id));
  const labels = new Map<string, string>();
  if (!unique.length) return labels;
  const collection = sizeCollection(connection);
  const options = { session, projection: sizeFields };
  // On a replica set, concurrent deletion/rename and assignment must conflict even across API instances.
  if (linking && session && unique.length === 1) {
    const row = await collection.findOneAndUpdate({ _id: unique[0] }, { $inc: { linksVersion: 1 } }, options);
    if (row) labels.set(String(row._id), row.isDefault ? '' : flyerSizeLabel(row));
  } else {
    const rows = await collection.find({ _id: { $in: unique } }, options).toArray();
    for (const row of rows) labels.set(String(row._id), row.isDefault ? '' : flyerSizeLabel(row));
  }
  if (labels.size !== unique.length)
    throw new ConflictException('Wybrany rozmiar już nie istnieje. Odśwież listę i wybierz inny rozmiar.');
  return labels;
}
