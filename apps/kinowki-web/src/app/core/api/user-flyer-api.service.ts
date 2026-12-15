import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type {
  CreateUserFlyerDto,
  ExchangeFlyerDto,
  PageResponseDto,
  SavedFlyerStatusDto,
  UpdateUserFlyerDto,
  UserFlyerQueryDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { queryParams } from './pagination';

@Service()
export class UserFlyerApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('user-flyer');

  create(input: CreateUserFlyerDto) {
    return this.http.post<SavedFlyerStatusDto>(this.url, input);
  }

  update(id: string, input: UpdateUserFlyerDto) {
    return this.http.put<SavedFlyerStatusDto>(this.url + '/' + id, input);
  }

  getFlyers(params: UserFlyerQueryDto) {
    return this.http.get<PageResponseDto<ExchangeFlyerDto>>(this.url, { params: queryParams(params) });
  }
}
