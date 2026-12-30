import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type {
  ApiResponseDto,
  CatalogRecord,
  DistributorReleaseStatsDto,
  GalleryFlyerDto,
  PageParams,
  PageResponseDto,
  ReleaseOptionDto,
  ReleaseOptionsQueryDto,
  ReleaseQueryDto,
  ReleaseWithFlyersDto,
  StoredReleaseDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { allPages, queryParams } from './pagination';

@Service()
export class ReleaseApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('release');

  getPage(params: ReleaseQueryDto) {
    return this.http.get<PageResponseDto<ReleaseWithFlyersDto> & { stats?: DistributorReleaseStatsDto }>(this.url, {
      params: queryParams(params),
    });
  }

  getAll(filters: Omit<ReleaseQueryDto, keyof PageParams>) {
    return allPages((page) => this.getPage({ ...filters, ...page }));
  }

  getFlyers(id: string) {
    return this.http.get<PageResponseDto<GalleryFlyerDto>>(this.url + '/' + id + '/flyers');
  }

  getOptions(title: string, first: number, rows: number) {
    return this.http.get<PageResponseDto<ReleaseOptionDto>>(this.url + '/options', {
      params: { film: title, first, rows } satisfies ReleaseOptionsQueryDto,
    });
  }

  delete({ _id: id, revision }: CatalogRecord) {
    return this.http.delete<ApiResponseDto<StoredReleaseDto>>(this.url + '/' + id, { body: { revision } });
  }
}
