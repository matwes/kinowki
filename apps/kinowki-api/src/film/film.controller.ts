import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { z } from 'zod';

import type { FilmWithReleasesDto, PageResponseDto, SaveFilmDto, UpdateFilmDto, UserDto } from '@kinowki/shared';

import { OptionalUser } from '../auth/current-user';
import { AdminGuard } from '../utils/admin.guard';
import { BodySchema, QuerySchema } from '../validation/request-validation';
import { filmQuery, filmBodies, deleteFilmBody } from '../validation/schemas';
import { FilmService } from './film.service';

@Controller('film')
export class FilmController {
  constructor(private readonly filmService: FilmService) {}

  @Get()
  @QuerySchema(filmQuery)
  async getAll(
    @Query() query: z.infer<typeof filmQuery>,
    @OptionalUser() user: UserDto | null
  ): Promise<PageResponseDto<FilmWithReleasesDto>> {
    return { message: 'All film data found successfully', ...(await this.filmService.getPage(query, user?._id)) };
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return { message: 'film found successfully', data: await this.filmService.get(id) };
  }

  @Get(':id/edit')
  @UseGuards(AdminGuard)
  async getForEdit(@Param('id') id: string) {
    return { message: 'Film loaded for editing', data: await this.filmService.getForEdit(id) };
  }

  @Post()
  @UseGuards(AdminGuard)
  @BodySchema(filmBodies.create)
  async create(@Body() input: SaveFilmDto) {
    return { message: 'film has been created successfully', data: await this.filmService.create(input) };
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  @BodySchema(filmBodies.update)
  async update(@Param('id') id: string, @Body() input: UpdateFilmDto) {
    return { message: 'film has been successfully updated', data: await this.filmService.update(id, input) };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  @BodySchema(deleteFilmBody)
  async delete(@Param('id') id: string, @Body() body: z.infer<typeof deleteFilmBody>) {
    return {
      message: 'Film deleted successfully',
      data: await this.filmService.delete(id, body.revision, body.releaseIds),
    };
  }
}
