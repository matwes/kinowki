import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Distributor, DistributorSchema } from '../distributor/distributor.schema';
import { DistributorStatsService } from '../distributor/distributor-stats.service';
import { Tag, TagSchema } from '../tag/tag.schema';
import { FilmGroup, FilmGroupSchema } from '../film-group/film-group.schema';
import { Film, FilmSchema } from '../film/film.schema';
import { Release, ReleaseSchema } from '../release/release.schema';
import { Flyer, FlyerSchema } from '../flyer/flyer.schema';
import { UserFlyer, UserFlyerSchema } from '../user-flyer/user-flyer.schema';
import { CatalogWrites } from './catalog-writes';
import { FlyerMetadataService } from './flyer-metadata.service';
import { FilmEditorService } from './film-editor.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Distributor.name, schema: DistributorSchema },
      { name: Tag.name, schema: TagSchema },
      { name: FilmGroup.name, schema: FilmGroupSchema },
      { name: Film.name, schema: FilmSchema },
      { name: Release.name, schema: ReleaseSchema },
      { name: Flyer.name, schema: FlyerSchema },
      { name: UserFlyer.name, schema: UserFlyerSchema },
    ]),
  ],
  providers: [CatalogWrites, FlyerMetadataService, FilmEditorService, DistributorStatsService],
  exports: [MongooseModule, CatalogWrites, FlyerMetadataService, FilmEditorService, DistributorStatsService],
})
export class CatalogWriteModule {}
