import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';

import type { CatalogRevision, CreateFlyerSizeDto, UpdateFlyerSizeDto } from '@kinowki/shared';

import { AdminGuard } from '../utils/admin.guard';
import { BodySchema } from '../validation/request-validation';
import { deleteCatalogBody, flyerSizeBodies } from '../validation/schemas';
import { FlyerSizeService } from './flyer-size.service';

@Controller('flyer-size')
export class FlyerSizeController {
  constructor(private readonly sizes: FlyerSizeService) {}

  @Get()
  async list() {
    return { message: 'Flyer sizes found successfully', data: await this.sizes.list() };
  }

  @Get('admin')
  @UseGuards(AdminGuard)
  async admin() {
    return { message: 'Flyer sizes with usage counts', data: await this.sizes.withCounts() };
  }

  @Post()
  @UseGuards(AdminGuard)
  @BodySchema(flyerSizeBodies.create)
  async create(@Body() input: CreateFlyerSizeDto) {
    return { message: 'Flyer size created', data: await this.sizes.create(input) };
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  @BodySchema(flyerSizeBodies.update)
  async update(@Param('id') id: string, @Body() input: UpdateFlyerSizeDto) {
    return { message: 'Flyer size updated', data: await this.sizes.update(id, input) };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  @BodySchema(deleteCatalogBody)
  async delete(@Param('id') id: string, @Body() body: CatalogRevision) {
    return { message: 'Flyer size deleted', data: await this.sizes.delete(id, body.revision) };
  }
}
