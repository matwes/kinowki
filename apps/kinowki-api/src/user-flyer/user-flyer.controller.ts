import type { z } from 'zod';
import { Body, Controller, Get, HttpStatus, Param, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';

import type { CreateUserFlyerDto, UpdateUserFlyerDto, UserDto, UserFlyerDto } from '@kinowki/shared';

import { CrudBodies, QuerySchema } from '../validation/request-validation';
import { userFlyerBodies, userFlyerQuery } from '../validation/schemas';
import { CrudController, errorHandler } from '../utils';
import type { UserFlyer } from './user-flyer.schema';
import { UserFlyerService } from './user-flyer.service';
import { CurrentUser, type SessionRequest } from '../auth/current-user';

@CrudBodies(userFlyerBodies)
@Controller('user-flyer')
export class UserFlyerController extends CrudController<
  UserFlyer,
  UserFlyerDto,
  CreateUserFlyerDto,
  UpdateUserFlyerDto
> {
  name = 'user flyer';

  constructor(private readonly userFlyerService: UserFlyerService) {
    super(userFlyerService);
  }

  @Get()
  @QuerySchema(userFlyerQuery)
  override async getAll(
    @Req() req: SessionRequest,
    @Res() res: Response,
    @Query() { user: userId, state, ...params }: z.infer<typeof userFlyerQuery>
  ) {
    try {
      const { data, totalRecords } = await this.userFlyerService.getAllWithReleases(
        state,
        userId,
        req.user?._id,
        params
      );
      res.status(HttpStatus.OK).json({
        message: `All ${this.name} data found successfully`,
        data,
        totalRecords,
      });
    } catch (err) {
      errorHandler(res, err, 'Getting user flyers');
    }
  }

  @Post()
  override async create(@CurrentUser() user: UserDto, @Res() res: Response, @Body() createDto: CreateUserFlyerDto) {
    const data = await this.userFlyerService.create({ ...createDto, user: user._id });
    const result = await this.userFlyerService.afterSave(data, true);
    res.status(HttpStatus.CREATED).json({ message: 'user flyer has been created successfully', ...result });
  }

  @Put(':id')
  override async update(
    @CurrentUser() user: UserDto,
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateDto: UpdateUserFlyerDto
  ) {
    const data = await this.userFlyerService.updateOwned(id, user._id, updateDto);
    const result = await this.userFlyerService.afterSave(data, updateDto.status !== undefined);
    res.status(HttpStatus.OK).json({ message: 'user flyer has been successfully updated', ...result });
  }
}
