import { Module } from '@nestjs/common';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';

import { FilmGroupService } from './film-group.service';
import { FilmGroupController } from './film-group.controller';
import { FilmModule } from '../film/film.module';
import { ReleaseModule } from '../release/release.module';

@Module({
  imports: [CatalogWriteModule, FilmModule, ReleaseModule],
  controllers: [FilmGroupController],
  providers: [FilmGroupService],
})
export class FilmGroupModule {}
