import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import type {
  ApiResponseDto,
  CreateTagDto,
  TagDto,
  NamedQueryDto,
  PageResponseDto,
  UpdateTagDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { allPages, queryParams } from './pagination';

@Injectable({ providedIn: 'root' })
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

  delete(id: string) {
    return this.http.delete<ApiResponseDto<TagDto>>(this.url + '/' + id);
  }
}
