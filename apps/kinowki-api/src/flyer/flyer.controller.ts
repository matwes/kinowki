import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { z } from 'zod';

import type {
  ApiResponseDto,
  CollectionFlyerDto,
  CreateFlyerDto,
  FlyerPassportDto,
  LargeFlyerDto,
  PageResponseDto,
  UpdateFlyerDto,
  UserDto,
} from '@kinowki/shared';

import { CurrentUser, OptionalUser } from '../auth/current-user';
import { AdminGuard } from '../utils/admin.guard';
import { BodySchema, QuerySchema } from '../validation/request-validation';
import { collectionQuery, deleteCatalogBody, flyerBodies, flyerQuery } from '../validation/schemas';
import { FlyerService } from './flyer.service';

@Controller('flyer')
export class FlyerController {
  constructor(private readonly flyerService: FlyerService) {}

  @Get()
  @QuerySchema(flyerQuery)
  async getAll(
    @Query() query: z.infer<typeof flyerQuery>,
    @OptionalUser() user: UserDto | null
  ): Promise<PageResponseDto<LargeFlyerDto>> {
    return { message: 'All flyer data found successfully', ...(await this.flyerService.getPage(query, user?._id)) };
  }

  @Get('highlight')
  async getHighlight() {
    return { message: 'Highlight found successfully', data: await this.flyerService.getHighlights() };
  }

  @Get('collection')
  @QuerySchema(collectionQuery)
  async getCollection(
    @Query() query: z.infer<typeof collectionQuery>,
    @CurrentUser() user: UserDto
  ): Promise<PageResponseDto<CollectionFlyerDto>> {
    return { message: 'Collection found successfully', ...(await this.flyerService.getCollection(query, user._id)) };
  }

  @Get(':id/edit')
  @UseGuards(AdminGuard)
  async getForEdit(@Param('id') id: string) {
    return { message: 'Flyer loaded for editing', data: await this.flyerService.getForEdit(id) };
  }

  @Get(':id/passport')
  async getPassport(@Param('id') id: string): Promise<ApiResponseDto<FlyerPassportDto>> {
    return { message: 'Flyer passport found successfully', data: await this.flyerService.getPassport(id) };
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return { message: 'flyer found successfully', data: await this.flyerService.get(id) };
  }

  @Post()
  @UseGuards(AdminGuard)
  @BodySchema(flyerBodies.create)
  async create(@Body() input: CreateFlyerDto) {
    return { message: 'flyer has been created successfully', data: await this.flyerService.create(input) };
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  @BodySchema(flyerBodies.update)
  async update(@Param('id') id: string, @Body() input: UpdateFlyerDto) {
    return { message: 'flyer has been successfully updated', data: await this.flyerService.update(id, input) };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  @BodySchema(deleteCatalogBody)
  async delete(@Param('id') id: string, @Body() body: z.infer<typeof deleteCatalogBody>) {
    return { message: 'flyer deleted successfully', data: await this.flyerService.delete(id, body.revision) };
  }
}
