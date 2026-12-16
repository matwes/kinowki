import { Module } from '@nestjs/common';
import { CatalogReadModule } from '../catalog-read/catalog-read.module';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';

import { FlyerSizeController } from '../flyer-size/flyer-size.controller';
import { FlyerSizeService } from '../flyer-size/flyer-size.service';
import { FlyerService } from './flyer.service';
import { FlyerController } from './flyer.controller';

@Module({
  imports: [CatalogWriteModule, CatalogReadModule],
  controllers: [FlyerController, FlyerSizeController],
  providers: [FlyerService, FlyerSizeService],
  exports: [FlyerService],
})
export class FlyerModule {}
