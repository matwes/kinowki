import type { z } from 'zod';
import { Body, Controller, Get, HttpStatus, Param, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';

import type { CreateUserFlyerDto, FlyerDto, UpdateUserFlyerDto, UserDto, UserFlyerDto } from '@kinowki/shared';

import { CrudBodies, QuerySchema } from '../validation/request-validation';
import { userFlyerBodies, userFlyerQuery } from '../validation/schemas';
import { CrudController, errorHandler } from '../utils';
import type { UserFlyer } from './user-flyer.schema';
import { UserFlyerService } from './user-flyer.service';
import { CurrentUser, type SessionRequest } from '../auth/current-user';
import { UserService } from '../user/user.service';

@CrudBodies(userFlyerBodies)
@Controller('user-flyer')
export class UserFlyerController extends CrudController<
  UserFlyer,
  UserFlyerDto,
  CreateUserFlyerDto,
  UpdateUserFlyerDto
> {
  name = 'user flyer';

  constructor(private readonly userFlyerService: UserFlyerService, private readonly userService: UserService) {
    super(userFlyerService);
    this.updateUsers().catch((err) => console.error('Updating user statistics failed:', err));
  }

  @Get()
  @QuerySchema(userFlyerQuery)
  override async getAll(
    @Req() req: SessionRequest,
    @Res() res: Response,
    @Query() { user: userId, state, ...params }: z.infer<typeof userFlyerQuery>
  ) {
    try {
      const result = await this.userFlyerService.getAllWithReleases(state, userId, req.user?._id, params);

      const flyers = result.data.map((userFlyer) => userFlyer.flyer as unknown as FlyerDto);

      if (result.data.length) {
        await this.userFlyerService.addUserStatus(req.user?._id, flyers);
      }

      res.status(HttpStatus.OK).json({
        message: `All ${this.name} data found successfully`,
        data: flyers,
        totalRecords: result.totalRecords,
      });
    } catch (err) {
      errorHandler(res, err, 'Getting user flyers');
    }
  }

  @Post()
  override async create(@CurrentUser() user: UserDto, @Res() res: Response, @Body() createDto: CreateUserFlyerDto) {
    const data = await this.userFlyerService.create({ ...createDto, user: user._id });
    this.userFlyerService.refreshUserStatsAndOffers(user._id);
    res.status(HttpStatus.CREATED).json({ message: 'user flyer has been created successfully', data });
  }

  @Put(':id')
  override async update(
    @CurrentUser() user: UserDto,
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateDto: UpdateUserFlyerDto
  ) {
    const data = await this.userFlyerService.updateOwned(id, user._id, updateDto);
    this.userFlyerService.refreshUserStatsAndOffers(user._id);
    res.status(HttpStatus.OK).json({ message: 'user flyer has been successfully updated', data });
  }

  private async updateUsers() {
    const users = await this.userService.getAll();
    await Promise.all(
      users.map(async (user) => {
        const stats = await this.userFlyerService.getUserFlyerStats(user._id);
        await this.userService.update(user._id, stats);
      })
    );
  }
}
