import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { FilmGroup, FilmGroupSchema } from './film-group.schema';
import { FilmGroupService } from './film-group.service';
import { FilmGroupController } from './film-group.controller';
import { FilmModule } from '../film/film.module';
import { ReleaseModule } from '../release/release.module';

@Module({
  imports: [MongooseModule.forFeature([{ name: FilmGroup.name, schema: FilmGroupSchema }]), FilmModule, ReleaseModule],
  controllers: [FilmGroupController],
  providers: [FilmGroupService],
})
export class FilmGroupModule {}
