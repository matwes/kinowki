import type { z } from 'zod';
import { Controller, Get, HttpStatus, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import { type FilterQuery, Types } from 'mongoose';

import type {
  PageResponseDto,
  ReleaseOptionDto,
  ReleaseWithFlyersDto,
  CreateReleaseDto,
  StoredReleaseDto,
  UpdateReleaseDto,
} from '@kinowki/shared';

import { CrudBodies, QuerySchema } from '../validation/request-validation';
import { releaseBodies, releaseOptionsQuery, releaseQuery } from '../validation/schemas';
import { CrudController, errorHandler, getRegex } from '../utils';
import { Release } from './release.schema';
import { CatalogService } from './catalog.service';
import { ReleaseService } from './release.service';
import type { SessionRequest } from '../auth/current-user';

@CrudBodies(releaseBodies)
@Controller('release')
export class ReleaseController extends CrudController<Release, StoredReleaseDto, CreateReleaseDto, UpdateReleaseDto> {
  name = 'release';

  constructor(private readonly releaseService: ReleaseService, private readonly catalog: CatalogService) {
    super(releaseService);
  }

  @Get('options')
  @QuerySchema(releaseOptionsQuery)
  async getOptions(
    @Query() { film, ...params }: z.infer<typeof releaseOptionsQuery>
  ): Promise<PageResponseDto<ReleaseOptionDto>> {
    return {
      message: 'Release options loaded successfully',
      ...(await this.releaseService.getOptions(params, getRegex(film))),
    };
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

      const releases = await this.catalog.withFlyers(data, req.user?._id);

      res.status(HttpStatus.OK).json({
        message: `All ${this.name} data found successfully`,
        data: releases,
        totalRecords,
      } satisfies PageResponseDto<ReleaseWithFlyersDto>);
    } catch (err) {
      errorHandler(res, err, 'Getting releases');
    }
  }
}
