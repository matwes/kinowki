import { Module } from '@nestjs/common';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';

import { ReleaseModule } from '../release/release.module';
import { FilmService } from './film.service';
import { FilmController } from './film.controller';

@Module({
  imports: [CatalogWriteModule, ReleaseModule],
  exports: [FilmService],
  controllers: [FilmController],
  providers: [FilmService],
})
export class FilmModule {}
