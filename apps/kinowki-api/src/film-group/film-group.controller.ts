import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { z } from 'zod';

import type { CreateFilmGroupDto, FilmGroupDto, PageResponseDto, UpdateFilmGroupDto, UserDto } from '@kinowki/shared';

import { OptionalUser } from '../auth/current-user';
import { AdminGuard } from '../utils/admin.guard';
import { BodySchema, QuerySchema } from '../validation/request-validation';
import { deleteCatalogBody, namedQuery, namedBodies } from '../validation/schemas';
import { FilmGroupService } from './film-group.service';

@Controller('film-group')
export class FilmGroupController {
  constructor(private readonly filmGroupService: FilmGroupService) {}

  @Get()
  @QuerySchema(namedQuery)
  async getAll(@Query() query: z.infer<typeof namedQuery>): Promise<PageResponseDto<FilmGroupDto>> {
    return { message: 'All film group data found successfully', ...(await this.filmGroupService.getPage(query)) };
  }

  @Get('film/:filmId')
  async getFilmGroup(@Param('filmId') filmId: string, @OptionalUser() user: UserDto | null) {
    return { message: 'Film group loaded successfully', data: await this.filmGroupService.forFilm(filmId, user?._id) };
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return { message: 'film group found successfully', data: await this.filmGroupService.get(id) };
  }

  @Post()
  @UseGuards(AdminGuard)
  @BodySchema(namedBodies.create)
  async create(@Body() input: CreateFilmGroupDto) {
    return { message: 'film group has been created successfully', data: await this.filmGroupService.create(input) };
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  @BodySchema(namedBodies.update)
  async update(@Param('id') id: string, @Body() input: UpdateFilmGroupDto) {
    return { message: 'film group has been successfully updated', data: await this.filmGroupService.update(id, input) };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  @BodySchema(deleteCatalogBody)
  async delete(@Param('id') id: string, @Body() body: z.infer<typeof deleteCatalogBody>) {
    return { message: 'film group deleted successfully', data: await this.filmGroupService.delete(id, body.revision) };
  }
}
