import { Module } from '@nestjs/common';

import { UserFlyerModule } from '../user-flyer/user-flyer.module';
import { UnmarkedFlyersController } from './unmarked-flyers.controller';

@Module({
  imports: [UserFlyerModule],
  controllers: [UnmarkedFlyersController],
})
export class UnmarkedFlyersModule {}
