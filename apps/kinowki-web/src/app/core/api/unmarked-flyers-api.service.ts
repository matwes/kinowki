import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type { ApiResponseDto } from '@kinowki/shared';

import { apiUrl } from './api-url';

@Service()
export class UnmarkedFlyersApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('unmarked-flyers');

  getTotal() {
    return this.http.get<ApiResponseDto<number>>(this.url);
  }

  markAsWanted() {
    return this.http.post<ApiResponseDto<number>>(this.url, {});
  }
}
