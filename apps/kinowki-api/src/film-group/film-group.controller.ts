import { Controller, Get, HttpStatus, Param, Req, Res } from '@nestjs/common';
import type { Response } from 'express';

import type { CreateFilmGroupDto, FilmGroupDetailsDto, FilmGroupDto, UpdateFilmGroupDto } from '@kinowki/shared';

import { CrudBodies } from '../validation/request-validation';
import { namedBodies } from '../validation/schemas';
import { CrudController, errorHandler } from '../utils';
import { FilmGroup } from './film-group.schema';
import { FilmGroupService } from './film-group.service';
import type { SessionRequest } from '../auth/current-user';
import { FilmService } from '../film/film.service';
import { CatalogService } from '../release/catalog.service';

@CrudBodies(namedBodies)
@Controller('film-group')
export class FilmGroupController extends CrudController<
  FilmGroup,
  FilmGroupDto,
  CreateFilmGroupDto,
  UpdateFilmGroupDto
> {
  name = 'film group';

  constructor(
    filmGroupService: FilmGroupService,
    private readonly filmService: FilmService,
    private readonly catalog: CatalogService
  ) {
    super(filmGroupService);
  }

  @Get('film/:filmId')
  async getFilmGroup(@Param('filmId') filmId: string, @Req() req: SessionRequest, @Res() res: Response) {
    try {
      const film = await this.filmService.catalogFilm(filmId);

      const group = film.group;
      const films = group ? await this.filmService.forGroup(group) : [film];
      const extendedFilms = await this.catalog.withReleases(films, req.user?._id);

      return res.status(HttpStatus.OK).json({
        message: 'Film group loaded successfully',
        data: {
          group: {
            id: group ?? film._id,
            name: group ? 'collection' : film.title,
            virtual: !group,
          },
          films: extendedFilms.sort((a, b) => {
            if (a.year !== b.year) {
              return a.year - b.year;
            }

            const firstReleaseA = a.releases[0]?.date ?? '';
            const firstReleaseB = b.releases[0]?.date ?? '';

            return firstReleaseA.localeCompare(firstReleaseB);
          }),
        } satisfies FilmGroupDetailsDto,
      });
    } catch (err) {
      return errorHandler(res, err, 'Getting film group');
    }
  }
}
