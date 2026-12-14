import type { z } from 'zod';
import { Controller, Get, HttpStatus, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import { type FilterQuery, Types } from 'mongoose';

import type { CreateReleaseDto, ReleaseDto, UpdateReleaseDto } from '@kinowki/shared';

import { CrudBodies, QuerySchema } from '../validation/request-validation';
import { releaseBodies, releaseQuery } from '../validation/schemas';
import { FlyerService } from '../flyer/flyer.service';
import { CrudController, errorHandler, getRegex, sortFlyers } from '../utils';
import { Release } from './release.schema';
import { ReleaseService } from './release.service';
import type { SessionRequest } from '../auth/current-user';
import { UserFlyerService } from '../user-flyer/user-flyer.service';

@CrudBodies(releaseBodies)
@Controller('release')
export class ReleaseController extends CrudController<Release, ReleaseDto, CreateReleaseDto, UpdateReleaseDto> {
  name = 'release';

  constructor(
    protected releaseService: ReleaseService,
    private readonly flyerService: FlyerService,
    private readonly userFlyerService: UserFlyerService
  ) {
    super(releaseService);
  }

  @Get()
  @QuerySchema(releaseQuery)
  override async getAll(
    @Req() req: SessionRequest,
    @Res() res: Response,
    @Query() { year, month, film, distributor, ...params }: z.infer<typeof releaseQuery>
  ) {
    try {
      const filters: FilterQuery<Release> = {};
      let revertDateSort = false;

      if (year && month) {
        const monthStr = String(month).padStart(2, '0');
        const nextMonth = month === 12 ? 1 : month + 1;
        const nextYear = month === 12 ? year + 1 : year;
        const nextMonthStr = String(nextMonth).padStart(2, '0');

        filters.date = {
          $gte: `${year}-${monthStr}-00`,
          $lt: `${nextYear}-${nextMonthStr}-00`,
        };
      }
      if (film) {
        filters['film.title'] = { $regex: getRegex(film) };
      }
      if (distributor) {
        filters['distributors'] = new Types.ObjectId(distributor);
        revertDateSort = true;
      }

      const { data, totalRecords } = await this.releaseService.getAllWithFilms(params, filters, revertDateSort);

      const extendedData = await Promise.all(
        data.map(async (release) => {
          const flyers = (await this.flyerService.getAll(undefined, { releases: release._id })).sort(sortFlyers);

          if (flyers.length) {
            await this.userFlyerService.addUserStatus(req.user?._id, flyers);
          }

          release.flyers = flyers;

          return release;
        })
      );

      res.status(HttpStatus.OK).json({
        message: `All ${this.name} data found successfully`,
        data: extendedData,
        totalRecords,
      });
    } catch (err) {
      errorHandler(res, err, 'Getting releases');
    }
  }
}
