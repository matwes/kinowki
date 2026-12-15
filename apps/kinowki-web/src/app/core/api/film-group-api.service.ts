import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type {
  ApiResponseDto,
  CatalogRecord,
  CreateFilmGroupDto,
  FilmGroupDetailsDto,
  FilmGroupDto,
  NamedQueryDto,
  PageResponseDto,
  UpdateFilmGroupDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { allPages, queryParams } from './pagination';

@Service()
export class FilmGroupApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('film-group');

  getPage(params: NamedQueryDto) {
    return this.http.get<PageResponseDto<FilmGroupDto>>(this.url, { params: queryParams(params) });
  }

  getAll() {
    return allPages((page) => this.getPage(page));
  }

  getGroupByFilm(id: string) {
    return this.http.get<ApiResponseDto<FilmGroupDetailsDto>>(this.url + '/film/' + id);
  }

  create(input: CreateFilmGroupDto) {
    return this.http.post<ApiResponseDto<FilmGroupDto>>(this.url, input);
  }

  update(id: string, input: UpdateFilmGroupDto) {
    return this.http.put<ApiResponseDto<FilmGroupDto>>(this.url + '/' + id, input);
  }

  delete({ _id: id, revision }: CatalogRecord) {
    return this.http.delete<ApiResponseDto<FilmGroupDto>>(this.url + '/' + id, { body: { revision } });
  }
}
