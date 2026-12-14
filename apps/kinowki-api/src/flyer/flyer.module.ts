import { Module } from '@nestjs/common';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';

import { FlyerService } from './flyer.service';
import { FlyerController } from './flyer.controller';

@Module({
  imports: [CatalogWriteModule],
  controllers: [FlyerController],
  providers: [FlyerService],
  exports: [FlyerService],
})
export class FlyerModule {}
