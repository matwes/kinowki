import type { Types } from 'mongoose';

import type { StoredReleaseDto } from '@kinowki/shared';
import type { Release } from './release.schema';

export function toStoredRelease(row: Release & { _id: Types.ObjectId }): StoredReleaseDto {
  return {
    _id: row._id.toString(),
    revision: row.revision ?? 0,
    film: row.film.toString(),
    date: row.date,
    distributors: row.distributors.map(String),
    releaseType: row.releaseType,
    note: row.note,
  };
}
