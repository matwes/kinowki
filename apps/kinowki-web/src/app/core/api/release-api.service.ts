import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import type {
  ApiResponseDto,
  PageParams,
  PageResponseDto,
  ReleaseOptionDto,
  ReleaseQueryDto,
  ReleaseWithFlyersDto,
  StoredReleaseDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { allPages, queryParams } from './pagination';

@Injectable({ providedIn: 'root' })
export class ReleaseApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('release');

  getPage(params: ReleaseQueryDto) {
    return this.http.get<PageResponseDto<ReleaseWithFlyersDto>>(this.url, { params: queryParams(params) });
  }

  getAll(filters: Omit<ReleaseQueryDto, keyof PageParams>) {
    return allPages((page) => this.getPage({ ...filters, ...page }));
  }

  getOptions(title: string, first: number, rows: number) {
    return this.http.get<PageResponseDto<ReleaseOptionDto>>(this.url + '/options', {
      params: { film: title, first, rows },
    });
  }

  getAllOptions(title: string, first: number) {
    return allPages((page) => this.getOptions(title, page.first, page.rows), first);
  }

  delete(id: string) {
    return this.http.delete<ApiResponseDto<StoredReleaseDto>>(this.url + '/' + id);
  }
}
