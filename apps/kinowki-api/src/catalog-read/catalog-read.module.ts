import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Flyer, FlyerSchema } from '../flyer/flyer.schema';
import { Release, ReleaseSchema } from '../release/release.schema';
import { FlyerSizeDirectory } from '../flyer-size/flyer-size-directory';
import { CatalogService } from './catalog.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Release.name, schema: ReleaseSchema },
      { name: Flyer.name, schema: FlyerSchema },
    ]),
  ],
  providers: [CatalogService, FlyerSizeDirectory],
  exports: [CatalogService, FlyerSizeDirectory],
})
export class CatalogReadModule {}
