import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';

import type {
  ApiResponseDto,
  CatalogRecord,
  CatalogRevision,
  NamedQueryDto,
  PageParams,
  PageResponseDto,
} from '@kinowki/shared';

import { allPages, queryParams } from './pagination';

export abstract class NamedCatalogApi<Item extends CatalogRecord, Input, Query extends NamedQueryDto = NamedQueryDto> {
  protected readonly http = inject(HttpClient);
  protected abstract readonly url: string;

  getPage(params: Query | PageParams) {
    return this.http.get<PageResponseDto<Item>>(this.url, { params: queryParams(params) });
  }

  getAll() {
    return allPages((page) => this.getPage(page));
  }

  create(input: Input) {
    return this.http.post<ApiResponseDto<Item>>(this.url, input);
  }

  update(id: string, input: Input & CatalogRevision) {
    return this.http.put<ApiResponseDto<Item>>(this.url + '/' + id, input);
  }

  delete({ _id: id, revision }: CatalogRecord) {
    return this.http.delete<ApiResponseDto<Item>>(this.url + '/' + id, { body: { revision } });
  }
}
