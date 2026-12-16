import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type {
  ApiResponseDto,
  CatalogRecord,
  CreateDistributorDto,
  DistributorDto,
  DistributorQueryDto,
  PageResponseDto,
  UpdateDistributorDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { allPages, queryParams } from './pagination';

@Service()
export class DistributorApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('distributor');

  getPage(params: DistributorQueryDto) {
    return this.http.get<PageResponseDto<DistributorDto>>(this.url, { params: queryParams(params) });
  }

  getAll() {
    return allPages((page) => this.getPage(page));
  }

  create(input: CreateDistributorDto) {
    return this.http.post<ApiResponseDto<DistributorDto>>(this.url, input);
  }

  update(id: string, input: UpdateDistributorDto) {
    return this.http.put<ApiResponseDto<DistributorDto>>(this.url + '/' + id, input);
  }

  delete({ _id: id, revision }: CatalogRecord) {
    return this.http.delete<ApiResponseDto<DistributorDto>>(this.url + '/' + id, { body: { revision } });
  }
}
