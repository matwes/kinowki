import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type { ApiResponseDto, ExchangeCollectorDto, ExchangePageDto, ExchangeQueryDto } from '@kinowki/shared';

import { apiUrl } from './api-url';
import { queryParams } from './pagination';

@Service()
export class ExchangeApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('exchange/collectors');

  getPage(query: ExchangeQueryDto) {
    return this.http.get<ExchangePageDto>(this.url, { params: queryParams(query) });
  }

  getCollector(id: string) {
    return this.http.get<ApiResponseDto<ExchangeCollectorDto>>(this.url + '/' + id);
  }
}
