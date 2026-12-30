import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { type Connection, mongo } from 'mongoose';

import { mongoDatabase } from '../utils/mongo-database';
import type { Migration } from './migration';
import { hashResetTokens } from './versions/001-hash-reset-tokens';
import { createIndexes } from './versions/002-create-indexes';
import { seedFlyerSizes } from './versions/003-flyer-sizes';
import { seedExchangeActivity } from './versions/004-exchange-activity';
import { createFilmwebIndex } from './versions/005-filmweb-index';
import { seedFirstScan } from './versions/006-first-scan';
import { seedFilmFlyerCounts } from './versions/007-film-flyer-counts';
import { seedReleaseFlyerCounts } from './versions/008-release-flyer-counts';

interface MigrationRecord {
  _id: string;
  owner?: string;
  leaseUntil?: Date;
  completedAt?: Date;
  durationMs?: number;
}

const leaseMs = 60_000;
const migrations = [
  hashResetTokens,
  createIndexes,
  seedFlyerSizes,
  seedExchangeActivity,
  createFilmwebIndex,
  seedFirstScan,
  seedFilmFlyerCounts,
  seedReleaseFlyerCounts,
];

@Injectable()
export class MigrationRunner implements OnModuleInit {
  private readonly logger = new Logger(MigrationRunner.name);

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async onModuleInit() {
    for (const migration of migrations) await this.apply(migration);
  }

  async apply(migration: Migration) {
    const history = mongoDatabase(this.connection).collection<MigrationRecord>('migrations');
    const _id = migration.id;
    const owner = randomUUID();
    const lease = () => new Date(Date.now() + leaseMs);

    // One document per version. Only a crashed or failed owner's lease may be reclaimed.
    for (;;) {
      const current = await history.findOne({ _id });
      if (current?.completedAt) return;
      if (!current) {
        try {
          const inserted = await history.insertOne({ _id, owner, leaseUntil: lease() });
          if (!inserted.acknowledged) throw new Error('Migration lock not confirmed: ' + _id);
          break;
        } catch (error) {
          if (!(error instanceof mongo.MongoServerError && error.code === 11000)) throw error;
          continue;
        }
      }
      const claim = await history.updateOne(
        { _id, completedAt: { $exists: false }, leaseUntil: { $lte: new Date() } },
        { $set: { owner, leaseUntil: lease() } }
      );
      if (claim.matchedCount === 1) break;
      await delay(500);
    }

    const started = Date.now();
    const renew = setInterval(() => {
      void history.updateOne({ _id, owner }, { $set: { leaseUntil: lease() } }).catch(() => {
        this.logger.warn('Could not renew migration lease: ' + _id);
      });
    }, leaseMs / 3);
    try {
      await migration.run(this.connection);
      const durationMs = Date.now() - started;
      const result = await history.updateOne(
        { _id, owner, leaseUntil: { $gt: new Date() } },
        { $set: { completedAt: new Date(), durationMs }, $unset: { owner: 1, leaseUntil: 1 } }
      );
      if (!result.acknowledged || result.matchedCount !== 1)
        throw new Error('Migration completion not confirmed: ' + _id);
      this.logger.log('Completed ' + _id + ' in ' + durationMs + ' ms');
    } catch (error) {
      await history.deleteOne({ _id, owner });
      throw error;
    } finally {
      clearInterval(renew);
    }
  }
}
