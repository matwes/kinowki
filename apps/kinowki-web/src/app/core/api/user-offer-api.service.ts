import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type { ApiResponseDto, UserOfferDto } from '@kinowki/shared';

import { apiUrl } from './api-url';

@Service()
export class UserOfferApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('user-offer');

  getUserOffers() {
    return this.http.get<ApiResponseDto<UserOfferDto>>(this.url);
  }
}
