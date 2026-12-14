import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import type { z } from 'zod';

import type {
  CreateUserFlyerDto,
  ExchangeFlyerDto,
  PageResponseDto,
  UpdateUserFlyerDto,
  UserDto,
} from '@kinowki/shared';

import { CurrentUser, OptionalUser } from '../auth/current-user';
import { BodySchema, QuerySchema } from '../validation/request-validation';
import { userFlyerQuery, userFlyerBodies } from '../validation/schemas';
import { UserFlyerService } from './user-flyer.service';

@Controller('user-flyer')
export class UserFlyerController {
  constructor(private readonly userFlyerService: UserFlyerService) {}

  @Get()
  @QuerySchema(userFlyerQuery)
  async getAll(
    @Query() query: z.infer<typeof userFlyerQuery>,
    @OptionalUser() user: UserDto | null
  ): Promise<PageResponseDto<ExchangeFlyerDto>> {
    return {
      message: 'All user flyer data found successfully',
      ...(await this.userFlyerService.getPage(query, user?._id)),
    };
  }

  @Post()
  @BodySchema(userFlyerBodies.create)
  async create(@CurrentUser() user: UserDto, @Body() input: CreateUserFlyerDto) {
    return {
      message: 'user flyer has been created successfully',
      ...(await this.userFlyerService.saveNew(user._id, input)),
    };
  }

  @Put(':id')
  @BodySchema(userFlyerBodies.update)
  async update(@CurrentUser() user: UserDto, @Param('id') id: string, @Body() input: UpdateUserFlyerDto) {
    return {
      message: 'user flyer has been successfully updated',
      ...(await this.userFlyerService.saveOwned(id, user._id, input)),
    };
  }
}
