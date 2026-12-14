import { Module } from '@nestjs/common';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';

import { TagService } from './tag.service';
import { TagController } from './tag.controller';

@Module({
  imports: [CatalogWriteModule],
  controllers: [TagController],
  providers: [TagService],
})
export class TagModule {}
