import { Module } from '@nestjs/common';

import { CatalogReadModule } from '../catalog-read/catalog-read.module';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';
import { FilmModule } from '../film/film.module';
import { FilmGroupController } from './film-group.controller';
import { FilmGroupService } from './film-group.service';

@Module({
  imports: [CatalogReadModule, CatalogWriteModule, FilmModule],
  controllers: [FilmGroupController],
  providers: [FilmGroupService],
})
export class FilmGroupModule {}
