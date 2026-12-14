import { Module } from '@nestjs/common';

import { CatalogReadModule } from '../catalog-read/catalog-read.module';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';
import { ReleaseController } from './release.controller';
import { ReleaseService } from './release.service';

@Module({
  imports: [CatalogReadModule, CatalogWriteModule],
  exports: [ReleaseService],
  controllers: [ReleaseController],
  providers: [ReleaseService],
})
export class ReleaseModule {}
