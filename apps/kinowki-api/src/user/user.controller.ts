import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { z } from 'zod';

import type {
  ApiResponseDto,
  CollectorDto,
  CreateUserDto,
  PageResponseDto,
  UpdateUserDto,
  UserDto,
  UserSettingsDto,
} from '@kinowki/shared';

import { CurrentUser, OptionalUser } from '../auth/current-user';
import { AdminGuard } from '../utils/admin.guard';
import { BodySchema, QuerySchema } from '../validation/request-validation';
import { pageQuery, userBodies, profileBody } from '../validation/schemas';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @QuerySchema(pageQuery)
  async getAll(
    @Query() query: z.infer<typeof pageQuery>,
    @OptionalUser() user: UserDto | null
  ): Promise<PageResponseDto<CollectorDto>> {
    return { message: 'All user data found successfully', ...(await this.userService.getCollectors(query, !!user)) };
  }

  @Get('names')
  @QuerySchema(pageQuery)
  async getNames(@Query() params: z.infer<typeof pageQuery>) {
    return { message: 'User names loaded successfully', ...(await this.userService.getNames(params)) };
  }

  @Get('me')
  getCurrentUser(@CurrentUser() user: UserDto): ApiResponseDto<UserSettingsDto> {
    const { email, name, city, colorFlyerTiles } = user;
    return { message: 'User settings loaded successfully', data: { email, name, city, colorFlyerTiles } };
  }

  @Put('me')
  @BodySchema(profileBody)
  async updateCurrentUser(@CurrentUser() user: UserDto, @Body() input: z.infer<typeof profileBody>) {
    const { name, city, colorFlyerTiles } = input;
    await this.userService.update(user._id, { name, city, colorFlyerTiles });
    return { message: 'user has been successfully updated' };
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return { message: 'user found successfully', data: await this.userService.getPublicProfile(id) };
  }

  @Post()
  @UseGuards(AdminGuard)
  @BodySchema(userBodies.create)
  async create(@Body() input: CreateUserDto) {
    return { message: 'user has been created successfully', data: await this.userService.create(input) };
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  @BodySchema(userBodies.update)
  async update(@Param('id') id: string, @Body() input: UpdateUserDto) {
    return { message: 'user has been successfully updated', data: await this.userService.update(id, input) };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  async delete(@Param('id') id: string) {
    return { message: 'user deleted successfully', data: await this.userService.delete(id) };
  }
}
