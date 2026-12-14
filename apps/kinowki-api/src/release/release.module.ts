import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Film, FilmSchema } from '../film/film.schema';
import { FlyerModule } from '../flyer/flyer.module';
import { Release, ReleaseSchema } from './release.schema';
import { CatalogService } from './catalog.service';
import { ReleaseService } from './release.service';
import { ReleaseController } from './release.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Release.name, schema: ReleaseSchema },
      { name: Film.name, schema: FilmSchema },
    ]),
    FlyerModule,
  ],
  exports: [ReleaseService, CatalogService],
  controllers: [ReleaseController],
  providers: [ReleaseService, CatalogService],
})
export class ReleaseModule {}
