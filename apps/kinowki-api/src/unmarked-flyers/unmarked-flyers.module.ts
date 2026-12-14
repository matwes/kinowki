import { Module } from '@nestjs/common';

import { FlyerModule } from '../flyer/flyer.module';
import { UnmarkedFlyersController } from './unmarked-flyers.controller';
import { UserFlyerModule } from '../user-flyer/user-flyer.module';

@Module({
  imports: [FlyerModule, UserFlyerModule],
  controllers: [UnmarkedFlyersController],
})
export class UnmarkedFlyersModule {}
