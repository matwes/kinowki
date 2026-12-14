import type { z } from 'zod';
import { Body, Controller, Get, HttpStatus, Param, Put, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';

import type { CreateUserDto, UpdateUserDto, UserDto } from '@kinowki/shared';

import { CrudBodies, QuerySchema, BodySchema } from '../validation/request-validation';
import { userBodies, pageQuery, profileBody } from '../validation/schemas';
import { CurrentUser } from '../auth/current-user';
import { CrudController, errorHandler } from '../utils';
import type { User } from './user.schema';
import { UserService } from './user.service';

@CrudBodies(userBodies)
@Controller('user')
export class UserController extends CrudController<User, UserDto, CreateUserDto, UpdateUserDto> {
  name = 'user';

  constructor(private readonly userService: UserService) {
    super(userService);
  }

  @Get()
  @QuerySchema(pageQuery)
  async getAll(@Req() req, @Res() res: Response, @Query() params: z.infer<typeof pageQuery>) {
    try {
      const [data, totalRecords] = await Promise.all([
        this.crudService.getAll(params, { isActive: true }),
        this.crudService.count({ isActive: true }),
      ]);
      res.status(HttpStatus.OK).json({
        message: `All ${this.name} data found successfully`,
        data,
        totalRecords,
      });
    } catch (err) {
      errorHandler(res, err, 'Getting users');
    }
  }

  @Get('me')
  getCurrentUser(@CurrentUser() user: UserDto) {
    const { email, name, city } = user;
    return { message: 'User settings loaded successfully', data: { email, name, city } };
  }

  @Get(':id')
  override async get(@Res() res: Response, @Param('id') id: string) {
    const data = await this.userService.getPublicProfile(id);
    res.status(HttpStatus.OK).json({ message: 'user found successfully', data });
  }

  @Put('me')
  @BodySchema(profileBody)
  async updateCurrentUser(@CurrentUser() user: UserDto, @Body() updateDto: z.infer<typeof profileBody>) {
    await this.userService.update(user._id, { name: updateDto.name, city: updateDto.city });
    return { message: 'user has been successfully updated' };
  }
}
