import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { z } from 'zod';

import type {
  CreateReleaseDto,
  DistributorReleaseStatsDto,
  PageResponseDto,
  ReleaseWithFlyersDto,
  UpdateReleaseDto,
  UserDto,
} from '@kinowki/shared';

import { OptionalUser } from '../auth/current-user';
import { AdminGuard } from '../utils/admin.guard';
import { BodySchema, QuerySchema } from '../validation/request-validation';
import { deleteCatalogBody, releaseQuery, releaseBodies, releaseOptionsQuery } from '../validation/schemas';
import { ReleaseService } from './release.service';

@Controller('release')
export class ReleaseController {
  constructor(private readonly releaseService: ReleaseService) {}

  @Get()
  @QuerySchema(releaseQuery)
  async getAll(
    @Query() query: z.infer<typeof releaseQuery>,
    @OptionalUser() user: UserDto | null
  ): Promise<PageResponseDto<ReleaseWithFlyersDto> & { stats?: DistributorReleaseStatsDto }> {
    return { message: 'All release data found successfully', ...(await this.releaseService.getPage(query, user?._id)) };
  }

  @Get('options')
  @QuerySchema(releaseOptionsQuery)
  async getOptions(@Query() query: z.infer<typeof releaseOptionsQuery>) {
    return { message: 'Release options loaded successfully', ...(await this.releaseService.getOptions(query)) };
  }

  @Get(':id/flyers')
  async gallery(@Param('id') id: string, @OptionalUser() user: UserDto | null) {
    const data = await this.releaseService.gallery(id, user?._id);
    return { message: 'Release flyers loaded successfully', data, totalRecords: data.length };
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return { message: 'release found successfully', data: await this.releaseService.get(id) };
  }

  @Post()
  @UseGuards(AdminGuard)
  @BodySchema(releaseBodies.create)
  async create(@Body() input: CreateReleaseDto) {
    return { message: 'release has been created successfully', data: await this.releaseService.create(input) };
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  @BodySchema(releaseBodies.update)
  async update(@Param('id') id: string, @Body() input: UpdateReleaseDto) {
    return { message: 'release has been successfully updated', data: await this.releaseService.update(id, input) };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  @BodySchema(deleteCatalogBody)
  async delete(@Param('id') id: string, @Body() body: z.infer<typeof deleteCatalogBody>) {
    return { message: 'release deleted successfully', data: await this.releaseService.delete(id, body.revision) };
  }
}
