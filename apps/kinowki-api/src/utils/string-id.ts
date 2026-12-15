import type { Types } from 'mongoose';

export function withStringId<T extends { _id: Types.ObjectId }>({ _id, ...doc }: T) {
  return { ...doc, _id: _id.toString() };
}
