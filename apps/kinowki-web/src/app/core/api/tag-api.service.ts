import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type {
  ApiResponseDto,
  CatalogRecord,
  CreateTagDto,
  TagDto,
  NamedQueryDto,
  PageResponseDto,
  UpdateTagDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { allPages, queryParams } from './pagination';

@Service()
export class TagApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('tag');

  getPage(params: NamedQueryDto) {
    return this.http.get<PageResponseDto<TagDto>>(this.url, { params: queryParams(params) });
  }

  getAll() {
    return allPages((page) => this.getPage(page));
  }

  create(input: CreateTagDto) {
    return this.http.post<ApiResponseDto<TagDto>>(this.url, input);
  }

  update(id: string, input: UpdateTagDto) {
    return this.http.put<ApiResponseDto<TagDto>>(this.url + '/' + id, input);
  }

  delete({ _id: id, revision }: CatalogRecord) {
    return this.http.delete<ApiResponseDto<TagDto>>(this.url + '/' + id, { body: { revision } });
  }
}
