import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection, Types } from 'mongoose';

import { compareFlyerDimensions, compareFlyerSizes, type FlyerSizeDto } from '@kinowki/shared';

import { withStringId } from '../utils/string-id';
import { sizeCollection, sizeFields } from './flyer-size.store';

@Injectable()
export class FlyerSizeDirectory {
  private cache?: { request: Promise<{ sizes: FlyerSizeDto[]; ranks: ReadonlyMap<string, number> }>; expires: number };

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async read(): Promise<FlyerSizeDto[]> {
    const sizes = await sizeCollection(this.connection).find({}, { projection: sizeFields }).toArray();
    return sizes.map(withStringId).sort(compareFlyerSizes);
  }

  invalidate() {
    this.cache = undefined;
  }

  private snapshot() {
    if (!this.cache || this.cache.expires <= Date.now()) {
      const request = this.read()
        .then((sizes) => ({
          sizes,
          ranks: new Map([...sizes].sort(compareFlyerDimensions).map(({ _id }, rank) => [_id, rank])),
        }))
        .catch((error: unknown) => {
          if (this.cache?.request === request) this.invalidate();
          throw error;
        });
      this.cache = { request, expires: Date.now() + 60_000 };
    }
    return this.cache.request;
  }

  async list() {
    return (await this.snapshot()).sizes;
  }

  async ranksFor(rows: readonly { size?: Types.ObjectId | null }[]) {
    // With at most one known size, only its position relative to missing sizes matters.
    const ranks = new Map<string, number>();
    for (const { size } of rows) {
      if (!size) continue;
      ranks.set(String(size), 0);
      if (ranks.size > 1) return (await this.snapshot()).ranks;
    }
    return ranks;
  }
}
