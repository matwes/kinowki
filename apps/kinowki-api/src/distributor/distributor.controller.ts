import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { z } from 'zod';

import type {
  CreateDistributorDto,
  DistributorActivityCounts,
  DistributorDto,
  PageResponseDto,
  UpdateDistributorDto,
} from '@kinowki/shared';

import { AdminGuard } from '../utils/admin.guard';
import { BodySchema, QuerySchema } from '../validation/request-validation';
import { deleteCatalogBody, distributorBodies, distributorQuery } from '../validation/schemas';
import { DistributorService } from './distributor.service';

@Controller('distributor')
export class DistributorController {
  constructor(private readonly distributorService: DistributorService) {}

  @Get()
  @QuerySchema(distributorQuery)
  async getAll(
    @Query() query: z.infer<typeof distributorQuery>
  ): Promise<PageResponseDto<DistributorDto> & { counts: DistributorActivityCounts }> {
    return { message: 'All distributor data found successfully', ...(await this.distributorService.getPage(query)) };
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return { message: 'distributor found successfully', data: await this.distributorService.get(id) };
  }

  @Post()
  @UseGuards(AdminGuard)
  @BodySchema(distributorBodies.create)
  async create(@Body() input: CreateDistributorDto) {
    return { message: 'distributor has been created successfully', data: await this.distributorService.create(input) };
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  @BodySchema(distributorBodies.update)
  async update(@Param('id') id: string, @Body() input: UpdateDistributorDto) {
    return {
      message: 'distributor has been successfully updated',
      data: await this.distributorService.update(id, input),
    };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  @BodySchema(deleteCatalogBody)
  async delete(@Param('id') id: string, @Body() body: z.infer<typeof deleteCatalogBody>) {
    return {
      message: 'distributor deleted successfully',
      data: await this.distributorService.delete(id, body.revision),
    };
  }
}
