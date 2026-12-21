import { Controller, Get } from '@nestjs/common';

import type { ApiResponseDto, HomeDto } from '@kinowki/shared';
import { HomeService } from './home.service';

@Controller('home')
export class HomeController {
  constructor(private readonly home: HomeService) {}

  @Get()
  async get(): Promise<ApiResponseDto<HomeDto>> {
    return { message: 'Home page loaded', data: await this.home.read() };
  }
}
