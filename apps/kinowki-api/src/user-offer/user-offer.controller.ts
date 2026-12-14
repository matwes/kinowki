import { Controller, Get } from '@nestjs/common';

import type { UserDto } from '@kinowki/shared';
import { CurrentUser } from '../auth/current-user';
import { UserOfferService } from './user-offer.service';

@Controller('user-offer')
export class UserOfferController {
  constructor(private readonly userOfferService: UserOfferService) {}

  @Get()
  async get(@CurrentUser() user: UserDto) {
    const userId = user._id;
    const userOffers = await this.userOfferService.getAll(undefined, {
      $or: [{ userTrade: userId }, { userWant: userId }],
    });
    const trade: Record<string, number> = {};
    const want: Record<string, number> = {};
    for (const offer of userOffers) {
      if (offer.userTrade.toString() === userId) {
        trade[offer.userWant.toString()] = offer.count;
      } else {
        want[offer.userTrade.toString()] = offer.count;
      }
    }
    return {
      message: 'user offer found successfully',
      data: { activeUser: userId, offers: { trade, want } },
    };
  }
}
