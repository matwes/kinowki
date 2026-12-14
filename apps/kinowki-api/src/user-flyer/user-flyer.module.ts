import { Module } from '@nestjs/common';
import { CatalogWriteModule } from '../catalog-write/catalog-write.module';

import { UserModule } from '../user/user.module';
import { UserFlyerService } from './user-flyer.service';
import { UserFlyerController } from './user-flyer.controller';
import { UserOfferController } from '../user-offer/user-offer.controller';
import { UserOfferService } from '../user-offer/user-offer.service';

@Module({
  imports: [CatalogWriteModule, UserModule],
  controllers: [UserFlyerController, UserOfferController],
  providers: [UserFlyerService, UserOfferService],
  exports: [UserFlyerService],
})
export class UserFlyerModule {}
