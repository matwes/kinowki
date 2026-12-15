import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { z } from 'zod';

import type { CreateTagDto, PageResponseDto, TagDto, UpdateTagDto } from '@kinowki/shared';

import { AdminGuard } from '../utils/admin.guard';
import { BodySchema, QuerySchema } from '../validation/request-validation';
import { deleteCatalogBody, namedQuery, namedBodies } from '../validation/schemas';
import { TagService } from './tag.service';

@Controller('tag')
export class TagController {
  constructor(private readonly tagService: TagService) {}

  @Get()
  @QuerySchema(namedQuery)
  async getAll(@Query() query: z.infer<typeof namedQuery>): Promise<PageResponseDto<TagDto>> {
    return { message: 'All tag data found successfully', ...(await this.tagService.getPage(query)) };
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return { message: 'tag found successfully', data: await this.tagService.get(id) };
  }

  @Post()
  @UseGuards(AdminGuard)
  @BodySchema(namedBodies.create)
  async create(@Body() input: CreateTagDto) {
    return { message: 'tag has been created successfully', data: await this.tagService.create(input) };
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  @BodySchema(namedBodies.update)
  async update(@Param('id') id: string, @Body() input: UpdateTagDto) {
    return { message: 'tag has been successfully updated', data: await this.tagService.update(id, input) };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  @BodySchema(deleteCatalogBody)
  async delete(@Param('id') id: string, @Body() body: z.infer<typeof deleteCatalogBody>) {
    return { message: 'tag deleted successfully', data: await this.tagService.delete(id, body.revision) };
  }
}
