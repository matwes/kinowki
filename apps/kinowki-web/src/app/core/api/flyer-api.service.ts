import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import type {
  ApiResponseDto,
  CreateFlyerDto,
  FlyerHighlightDto,
  FlyerQueryDto,
  FlyerWithStatusesDto,
  PageResponseDto,
  StoredFlyerDto,
  UpdateFlyerDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { queryParams } from './pagination';

@Injectable({ providedIn: 'root' })
export class FlyerApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('flyer');

  getPage(params: FlyerQueryDto) {
    return this.http.get<PageResponseDto<FlyerWithStatusesDto>>(this.url, { params: queryParams(params) });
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

  delete(id: string) {
    return this.http.delete<ApiResponseDto<StoredFlyerDto>>(this.url + '/' + id);
  }
}
