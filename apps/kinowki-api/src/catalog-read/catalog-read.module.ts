import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Distributor, DistributorSchema } from '../distributor/distributor.schema';
import { Film, FilmSchema } from '../film/film.schema';
import { CatalogAuditController } from './catalog-audit.controller';
import { CatalogAuditService } from './catalog-audit.service';
import { Flyer, FlyerSchema } from '../flyer/flyer.schema';
import { Release, ReleaseSchema } from '../release/release.schema';
import { FlyerSizeDirectory } from '../flyer-size/flyer-size-directory';
import { HomeController } from './home.controller';
import { HomeService } from './home.service';
import { CatalogService } from './catalog.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Distributor.name, schema: DistributorSchema },
      { name: Film.name, schema: FilmSchema },
      { name: Release.name, schema: ReleaseSchema },
      { name: Flyer.name, schema: FlyerSchema },
    ]),
  ],
  controllers: [CatalogAuditController, HomeController],
  providers: [CatalogAuditService, CatalogService, FlyerSizeDirectory, HomeService],
  exports: [CatalogService, FlyerSizeDirectory],
})
export class CatalogReadModule {}
