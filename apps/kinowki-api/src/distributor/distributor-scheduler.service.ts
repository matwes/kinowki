import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Connection } from 'mongoose';

import { mongoDatabase } from '../utils/mongo-database';
import { CatalogWrites } from '../catalog-write/catalog-writes';
import { DistributorStatsService, todayUtc } from './distributor-stats.service';

type Checkpoint = { _id: string; before: string };

@Injectable()
export class DistributorSchedulerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DistributorSchedulerService.name);
  private before?: string;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly writes: CatalogWrites,
    private readonly stats: DistributorStatsService
  ) {}

  async onApplicationBootstrap() {
    try {
      await this.updateDistributorsData();
    } catch (error) {
      this.logger.error('Distributor statistics will be retried at the next scheduled run', error);
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM, { timeZone: 'UTC' })
  async updateDistributorsData() {
    const today = todayUtc();
    const checkpoints = mongoDatabase(this.connection).collection<Checkpoint>('catalogCheckpoints');
    const key = { _id: 'distributorStats' };
    await this.writes.run(async (session) => {
      const before = this.before ?? (await checkpoints.findOne(key, { session }))?.before;
      if (before && before >= today) return;
      const count = await this.stats.rollover(before, today, session);
      // Empty intervals need no durable write. A restart can safely check them again.
      if (count || !before) {
        await checkpoints.updateOne(key, { $max: { before: today } }, { upsert: true, session });
      }
    });
    this.before = today;
  }
}
