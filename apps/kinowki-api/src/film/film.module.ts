import { Module } from '@nestjs/common';

import { CatalogReadModule } from '../catalog-read/catalog-read.module';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';
import { FilmController } from './film.controller';
import { FilmService } from './film.service';

@Module({
  imports: [CatalogReadModule, CatalogWriteModule],
  exports: [FilmService],
  controllers: [FilmController],
  providers: [FilmService],
})
export class FilmModule {}
