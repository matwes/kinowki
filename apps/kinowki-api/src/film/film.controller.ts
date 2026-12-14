import type { z } from 'zod';
import { Controller, Get, HttpStatus, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { FilterQuery } from 'mongoose';

import type { PageResponseDto, FilmWithReleasesDto, CreateFilmDto, FilmDto, UpdateFilmDto } from '@kinowki/shared';

import { CrudBodies, QuerySchema } from '../validation/request-validation';
import { filmBodies, filmQuery } from '../validation/schemas';
import type { SessionRequest } from '../auth/current-user';
import { CatalogService } from '../release/catalog.service';
import { CrudController, errorHandler, getRegex } from '../utils';
import { Film } from './film.schema';
import { FilmService } from './film.service';

@CrudBodies(filmBodies)
@Controller('film')
export class FilmController extends CrudController<Film, FilmDto, CreateFilmDto, UpdateFilmDto> {
  name = 'film';

  constructor(private readonly filmService: FilmService, private readonly catalog: CatalogService) {
    super(filmService);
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
