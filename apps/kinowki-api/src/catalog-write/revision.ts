import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ClientSession, Model, Types } from 'mongoose';

type Id = string | Types.ObjectId;

function conflict() {
  return new ConflictException('Dane zmieniły się od otwarcia formularza. Odśwież listę i ponownie otwórz rekord.');
}

export function checkRevision(row: { revision?: number }, expected: number) {
  if ((row.revision ?? 0) !== expected) throw conflict();
}

// Legacy documents have no revision until the first edit. Match it atomically with the write.
export function atRevision(id: Id, revision: number) {
  return { _id: id, revision: revision === 0 ? { $in: [null, 0] } : revision };
}

export async function missingOrChanged<T>(model: Model<T>, id: Id, session?: ClientSession): Promise<never> {
  if (await model.exists({ _id: id }).setOptions({ session }).exec()) throw conflict();
  throw new NotFoundException();
}
