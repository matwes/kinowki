import { Module } from '@nestjs/common';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';
import { DistributorService } from './distributor.service';
import { DistributorController } from './distributor.controller';
import { DistributorSchedulerService } from './distributor-scheduler.service';

@Module({
  imports: [CatalogWriteModule],
  controllers: [DistributorController],
  providers: [DistributorService, DistributorSchedulerService],
})
export class DistributorModule {}
