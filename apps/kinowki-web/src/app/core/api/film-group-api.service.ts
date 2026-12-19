import { Service } from '@angular/core';

import type { ApiResponseDto, CreateFilmGroupDto, FilmGroupDetailsDto, FilmGroupDto } from '@kinowki/shared';
import { apiUrl } from './api-url';
import { NamedCatalogApi } from './named-catalog-api';

@Service()
export class FilmGroupApiService extends NamedCatalogApi<FilmGroupDto, CreateFilmGroupDto> {
  protected readonly url = apiUrl('film-group');

  getGroupByFilm(id: string) {
    return this.http.get<ApiResponseDto<FilmGroupDetailsDto>>(this.url + '/film/' + id);
  }
}
