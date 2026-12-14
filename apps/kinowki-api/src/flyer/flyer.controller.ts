import type { z } from 'zod';
import { Controller, Get, HttpStatus, Query, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { FilterQuery } from 'mongoose';

import type {
  PageResponseDto,
  FlyerWithStatusesDto,
  CreateFlyerDto,
  StoredFlyerDto,
  UpdateFlyerDto,
} from '@kinowki/shared';

import { CrudBodies, QuerySchema } from '../validation/request-validation';
import { flyerBodies, flyerQuery } from '../validation/schemas';
import type { SessionRequest } from '../auth/current-user';
import { CrudController, errorHandler, getRegex } from '../utils';
import { Flyer } from './flyer.schema';
import { FlyerService } from './flyer.service';

@CrudBodies(flyerBodies)
@Controller('flyer')
export class FlyerController extends CrudController<Flyer, StoredFlyerDto, CreateFlyerDto, UpdateFlyerDto> {
  name = 'flyer';

  constructor(private readonly flyerService: FlyerService) {
    super(flyerService);
  }

  @Get('/highlight')
  async getHighlight(@Res() res: Response) {
    try {
      const highlight = await this.flyerService.getHighlights();
      res.status(HttpStatus.OK).json({
        message: `Highlight found successfully`,
        data: highlight,
      });
    } catch (err) {
      errorHandler(res, err, `Getting highlight`);
    }
  }

  @Get()
  @QuerySchema(flyerQuery)
  override async getAll(
    @Req() req: SessionRequest,
    @Res() res: Response,
    @Query()
    { sort: flyerSort, filterName, flyerKind, flyerType, flyerSize, flyerTags, ...params }: z.infer<typeof flyerQuery>
  ) {
    try {
      const filters: FilterQuery<Flyer> = {
        ...(filterName ? { filterName: { $regex: getRegex(filterName) } } : {}),
        ...(flyerKind !== undefined ? { kind: flyerKind } : {}),
        ...(flyerType !== undefined ? { type: flyerType } : {}),
        ...(flyerSize !== undefined ? { size: flyerSize } : {}),
        ...(flyerTags ? { tags: flyerTags } : {}),
      };
      const sort: Record<string, 1 | -1> | undefined =
        flyerSort === 1
          ? { createdAt: -1 }
          : flyerSort === 2
          ? { sortDate: -1, sortName: 1 }
          : flyerSort === 3
          ? { sortName: 1, sortDate: -1 }
          : undefined;

      const [data, totalRecords] = await Promise.all([
        this.flyerService.getAllWithReleases(params, filters, sort, req.user?._id),
        this.crudService.count(filters),
      ]);

      res.status(HttpStatus.OK).json({
        message: `All ${this.name} data found successfully`,
        data,
        totalRecords,
      } satisfies PageResponseDto<FlyerWithStatusesDto>);
    } catch (err) {
      errorHandler(res, err, 'Getting flyers');
    }
  }
}
