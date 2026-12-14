import { Module } from '@nestjs/common';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';

import { CatalogService } from './catalog.service';
import { ReleaseService } from './release.service';
import { ReleaseController } from './release.controller';

@Module({
  imports: [CatalogWriteModule],
  exports: [ReleaseService, CatalogService],
  controllers: [ReleaseController],
  providers: [ReleaseService, CatalogService],
})
export class ReleaseModule {}
