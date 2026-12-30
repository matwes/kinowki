import { Controller, Get, Param, Query } from '@nestjs/common';
import type { z } from 'zod';

import type { ApiResponseDto, ExchangeCollectorDto, ExchangePageDto, UserDto } from '@kinowki/shared';

import { OptionalUser } from '../auth/current-user';
import { QuerySchema } from '../validation/request-validation';
import { exchangeQuery } from '../validation/schemas';
import { ExchangeService } from './exchange.service';

@Controller('exchange/collectors')
export class ExchangeController {
  constructor(private readonly exchange: ExchangeService) {}

  @Get()
  @QuerySchema(exchangeQuery)
  async getPage(
    @Query() query: z.infer<typeof exchangeQuery>,
    @OptionalUser() user: UserDto | null
  ): Promise<ExchangePageDto> {
    return { message: 'Collectors loaded successfully', ...(await this.exchange.getPage(query, user?._id)) };
  }

  @Get(':id')
  async get(
    @Param('id') id: string,
    @OptionalUser() user: UserDto | null
  ): Promise<ApiResponseDto<ExchangeCollectorDto>> {
    return { message: 'Collector loaded successfully', data: await this.exchange.get(id, user?._id) };
  }
}
