import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';

import { type UserDto, UserFlyerStatus } from '@kinowki/shared';
import { CurrentUser } from '../auth/current-user';
import { FlyerService } from '../flyer/flyer.service';
import { UserFlyerService } from '../user-flyer/user-flyer.service';

@Controller('unmarked-flyers')
export class UnmarkedFlyersController {
  constructor(private readonly flyerService: FlyerService, private readonly userFlyerService: UserFlyerService) {}

  @Get()
  async getTotal(@CurrentUser() user: UserDto) {
    const [total, marked] = await Promise.all([
      this.flyerService.count(),
      this.userFlyerService.count({ user: user._id }),
    ]);
    return { message: 'Unmarked flyer count loaded successfully', data: total - marked };
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  async markAsWanted(@CurrentUser() user: UserDto) {
    const userId = user._id;
    const [existing, allFlyers] = await Promise.all([
      this.userFlyerService.getAll(undefined, { user: userId }),
      this.flyerService.getAll(),
    ]);
    const existingIds = new Set(existing.map((userFlyer) => userFlyer.flyer.toString()));

    const toInsert = allFlyers
      .filter((flyer) => !existingIds.has(flyer._id.toString()))
      .map((flyer) => ({
        user: userId,
        flyer: flyer._id,
        flyerName: `${flyer.sortDate} ${flyer.sortName}`,
        status: UserFlyerStatus.WANT,
      }));

    if (toInsert.length > 0) {
      await this.userFlyerService.insertMany(toInsert);
    }

    this.userFlyerService.refreshUserStatsAndOffers(userId);
    return { message: 'All unmarked flyers marked as WANT', data: toInsert.length };
  }
}
