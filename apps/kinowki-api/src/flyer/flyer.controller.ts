import type { z } from 'zod';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Logger,
  Param,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { FilterQuery } from 'mongoose';

import type { CreateFlyerDto, FlyerDto, UpdateFlyerDto } from '@kinowki/shared';

import { CrudBodies, QuerySchema } from '../validation/request-validation';
import { flyerBodies, flyerQuery } from '../validation/schemas';
import type { SessionRequest } from '../auth/current-user';
import { UserFlyerService } from '../user-flyer/user-flyer.service';
import { AdminGuard, CrudController, errorHandler, getRegex } from '../utils';
import { Flyer } from './flyer.schema';
import { FlyerService } from './flyer.service';

@CrudBodies(flyerBodies)
@Controller('flyer')
export class FlyerController extends CrudController<Flyer, FlyerDto, CreateFlyerDto, UpdateFlyerDto> {
  private readonly logger = new Logger(FlyerController.name);

  name = 'flyer';

  constructor(protected flyerService: FlyerService, private readonly userFlyerService: UserFlyerService) {
    super(flyerService);
  }

  @Get('/highlight')
  async getHighlight(@Res() res: Response) {
    try {
      const highlight = await this.flyerService.getAllWithReleases(undefined, { highlight: true });
      res.status(HttpStatus.OK).json({
        message: `Highlight found successfully`,
        data: highlight,
      });
    } catch (err) {
      errorHandler(res, err, `Getting highlight`);
    }
  }

  @UseGuards(AdminGuard)
  @Put('/:id')
  async update(
    @Req() req: SessionRequest,
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateDto: UpdateFlyerDto
  ) {
    try {
      const existingItem = await this.crudService.update(id, updateDto);
      const flyerName = `${existingItem.sortDate} ${existingItem.sortName}`;

      await this.userFlyerService.updateFlyerName(existingItem._id, flyerName);

      res.status(HttpStatus.OK).json({
        message: `${this.name} has been successfully updated`,
        data: existingItem,
      });
    } catch (err) {
      errorHandler(res, err, 'Updating flyer');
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
        this.flyerService.getAllWithReleases(params, filters, sort),
        this.crudService.count(filters),
      ]);

      if (data.length) {
        await this.userFlyerService.addUserStatus(req.user?._id, data);
      }

      res.status(HttpStatus.OK).json({
        message: `All ${this.name} data found successfully`,
        data,
        totalRecords,
      });
    } catch (err) {
      errorHandler(res, err, 'Getting flyers');
    }
  }

  @UseGuards(AdminGuard)
  @Delete('/:id')
  async delete(@Res() res: Response, @Param('id') id: string) {
    try {
      const deletedItem = await this.flyerService.delete(id);
      const deleteUserFlyers = await this.userFlyerService.deleteMany({ flyer: id });

      console.log(`Flyer ${id} and ${deleteUserFlyers.deletedCount} user statuses deleted`);

      res.status(HttpStatus.OK).json({
        message: `${this.name} deleted successfully`,
        data: deletedItem,
      });
    } catch (err) {
      errorHandler(res, err, `Deleting ${this.name}`);
    }
  }
}
