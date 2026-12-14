import type { z } from 'zod';
import { Body, Delete, Param, UseGuards, Controller, Get, HttpStatus, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { FilterQuery } from 'mongoose';

import type { PageResponseDto, FilmWithReleasesDto, SaveFilmDto, FilmDto, UpdateFilmDto } from '@kinowki/shared';

import { BodySchema, CrudBodies, QuerySchema } from '../validation/request-validation';
import { deleteFilmBody, filmBodies, filmQuery } from '../validation/schemas';
import type { SessionRequest } from '../auth/current-user';
import { CatalogService } from '../release/catalog.service';
import { AdminGuard, CrudController, errorHandler, getRegex } from '../utils';
import { Film } from './film.schema';
import { FilmService } from './film.service';

@CrudBodies(filmBodies)
@Controller('film')
export class FilmController extends CrudController<Film, FilmDto, SaveFilmDto, UpdateFilmDto> {
  name = 'film';

  constructor(private readonly filmService: FilmService, private readonly catalog: CatalogService) {
    super(filmService);
  }

  @UseGuards(AdminGuard)
  @Delete(':id')
  @BodySchema(deleteFilmBody)
  override async delete(@Res() res: Response, @Param('id') id: string, @Body() body?: z.infer<typeof deleteFilmBody>) {
    const data = await this.filmService.delete(id, body?.releaseIds);
    res.status(HttpStatus.OK).json({ message: 'Film deleted successfully', data });
  }

  @Get()
  @QuerySchema(filmQuery)
  override async getAll(
    @Req() req: SessionRequest,
    @Res() res: Response,
    @Query() { title, genres, letter, ...params }: z.infer<typeof filmQuery>
  ) {
    try {
      const filters: FilterQuery<Film> = {
        ...(letter ? { firstLetter: letter.toUpperCase() } : {}),
        ...(title
          ? { $or: [{ title: { $regex: getRegex(title) } }, { originalTitle: { $regex: getRegex(title) } }] }
          : {}),
        ...(genres ? { genres: { $all: genres } } : {}),
      };

      const { data, totalRecords } = await this.filmService.page(params, filters);
      const films = await this.catalog.withReleases(data, req.user?._id);

      res.status(HttpStatus.OK).json({
        message: `All ${this.name} data found successfully`,
        data: films,
        totalRecords,
      } satisfies PageResponseDto<FilmWithReleasesDto>);
    } catch (err) {
      errorHandler(res, err, 'Getting films');
    }
  }
}
