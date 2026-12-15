import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type {
  ApiResponseDto,
  CatalogRecord,
  CollectionFlyerDto,
  CollectionQueryDto,
  CreateFlyerDto,
  FlyerHighlightDto,
  FlyerQueryDto,
  FlyerWithStatusesDto,
  PageResponseDto,
  StoredFlyerDto,
  UpdateFlyerDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { allPages, queryParams } from './pagination';

@Service()
export class FlyerApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('flyer');

  getPage(params: FlyerQueryDto) {
    return this.http.get<PageResponseDto<FlyerWithStatusesDto>>(this.url, { params: queryParams(params) });
  }

  getCollection(year: number) {
    return allPages(({ first }) =>
      this.http.get<PageResponseDto<CollectionFlyerDto>>(this.url + '/collection', {
        params: { year, first } satisfies CollectionQueryDto,
      })
    );
  }

  getHighlight() {
    return this.http.get<ApiResponseDto<FlyerHighlightDto[]>>(this.url + '/highlight');
  }

  create(input: CreateFlyerDto) {
    return this.http.post<ApiResponseDto<StoredFlyerDto>>(this.url, input);
  }

  update(id: string, input: UpdateFlyerDto) {
    return this.http.put<ApiResponseDto<StoredFlyerDto>>(this.url + '/' + id, input);
  }

  delete({ _id: id, revision }: CatalogRecord) {
    return this.http.delete<ApiResponseDto<StoredFlyerDto>>(this.url + '/' + id, { body: { revision } });
  }
}
