import { Body, Controller, Get, HttpStatus, Param, ParseIntPipe, Put, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';

import type { CreateUserDto, UpdateUserDto, UserDto } from '@kinowki/shared';
import { CurrentUser } from '../auth/current-user';
import { CrudController, errorHandler } from '../utils';
import type { User } from './user.schema';
import { UserService } from './user.service';

@Controller('user')
export class UserController extends CrudController<User, UserDto, CreateUserDto, UpdateUserDto> {
  name = 'user';

  constructor(private readonly userService: UserService) {
    super(userService);
  }

  @Get()
  async getAll(
    @Req() req,
    @Res() res: Response,
    @Query('first', new ParseIntPipe({ optional: true })) first?: number,
    @Query('rows', new ParseIntPipe({ optional: true })) rows?: number
  ) {
    try {
      const params = rows ? { first: first || 0, rows } : undefined;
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
  async updateCurrentUser(@CurrentUser() user: UserDto, @Body() updateDto: UpdateUserDto) {
    await this.userService.update(user._id, {
      ...(updateDto.name !== undefined && { name: updateDto.name }),
      ...(updateDto.city !== undefined && { city: updateDto.city }),
    });
    return { message: 'user has been successfully updated' };
  }
}
