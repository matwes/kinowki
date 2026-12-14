import type { z } from 'zod';
import { Controller, Get, HttpStatus, Query, Req, Res } from '@nestjs/common';
import { Response } from 'express';
import { FilterQuery } from 'mongoose';

import { CreateDistributorDto, DistributorDto, UpdateDistributorDto } from '@kinowki/shared';

import { CrudBodies, QuerySchema } from '../validation/request-validation';
import { namedBodies, distributorQuery } from '../validation/schemas';
import { CrudController, errorHandler, getRegex } from '../utils';
import { Distributor } from './distributor.schema';
import { DistributorService } from './distributor.service';

@CrudBodies(namedBodies)
@Controller('distributor')
export class DistributorController extends CrudController<
  Distributor,
  DistributorDto,
  CreateDistributorDto,
  UpdateDistributorDto
> {
  name = 'distributor';

  constructor(distributorService: DistributorService) {
    super(distributorService);
  }

  @Get()
  @QuerySchema(distributorQuery)
  override async getAll(
    @Req() req,
    @Res() res: Response,
    @Query() { name, ...params }: z.infer<typeof distributorQuery>
  ) {
    try {
      const filters: FilterQuery<Distributor> = {
        ...(name ? { name: { $regex: getRegex(name) } } : {}),
      };

      const [data, totalRecords] = await Promise.all([
        this.crudService.getAll(params, filters),
        this.crudService.count(filters),
      ]);
      res.status(HttpStatus.OK).json({
        message: `All ${this.name} data found successfully`,
        data,
        totalRecords,
      });
    } catch (err) {
      errorHandler(res, err, 'Getting distributors');
    }
  }
}
