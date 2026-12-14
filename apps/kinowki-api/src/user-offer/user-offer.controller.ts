import { Controller, Get } from '@nestjs/common';

import type { UserDto } from '@kinowki/shared';
import { CurrentUser } from '../auth/current-user';
import { UserOfferService } from './user-offer.service';

@Controller('user-offer')
export class UserOfferController {
  constructor(private readonly userOfferService: UserOfferService) {}

  @Get()
  async get(@CurrentUser() user: UserDto) {
    return {
      message: 'user offer found successfully',
      data: await this.userOfferService.getOffers(user._id),
    };
  }
}
