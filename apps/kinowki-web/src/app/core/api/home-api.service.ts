import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map } from 'rxjs';

import type { ApiResponseDto, HomeDto } from '@kinowki/shared';
import { apiUrl } from './api-url';

@Service()
export class HomeApiService {
  private readonly http = inject(HttpClient);

  get() {
    return this.http.get<ApiResponseDto<HomeDto>>(apiUrl('home')).pipe(map(({ data }) => data));
  }
}
