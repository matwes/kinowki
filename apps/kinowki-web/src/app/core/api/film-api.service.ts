import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type {
  ApiResponseDto,
  DeleteFilmDto,
  FilmDto,
  FilmQueryDto,
  FilmWithReleasesDto,
  PageResponseDto,
  SaveFilmDto,
  UpdateFilmDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { queryParams } from './pagination';

@Service()
export class FilmApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('film');

  getPage(params: FilmQueryDto) {
    return this.http.get<PageResponseDto<FilmWithReleasesDto>>(this.url, { params: queryParams(params) });
  }

  create(input: SaveFilmDto) {
    return this.http.post<ApiResponseDto<FilmDto>>(this.url, input);
  }

  update(id: string, input: UpdateFilmDto) {
    return this.http.put<ApiResponseDto<FilmDto>>(this.url + '/' + id, input);
  }

  delete({ _id: id, revision, releases }: FilmWithReleasesDto) {
    return this.http.delete<ApiResponseDto<FilmDto>>(this.url + '/' + id, {
      body: { revision, releaseIds: releases.map(({ _id }) => _id) } satisfies DeleteFilmDto,
    });
  }
}
