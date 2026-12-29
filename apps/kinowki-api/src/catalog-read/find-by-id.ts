import { NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

export function findByIdOrFail<T>(model: Model<T>, id: string) {
  return model
    .findById(id)
    .lean()
    .orFail(() => new NotFoundException())
    .exec();
}
