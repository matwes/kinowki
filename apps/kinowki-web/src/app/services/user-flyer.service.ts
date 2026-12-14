import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import type {
  UserFlyerFilter,
  CreateUserFlyerDto,
  ExchangeFlyerDto,
  PageParams,
  PageResponseDto,
  SavedFlyerStatusDto,
  UpdateUserFlyerDto,
} from '@kinowki/shared';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class UserFlyerService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl + '/user-flyer';

  create(dto: CreateUserFlyerDto) {
    return this.http.post<SavedFlyerStatusDto>(this.url, dto);
  }

  update(id: string, dto: UpdateUserFlyerDto) {
    return this.http.put<SavedFlyerStatusDto>(this.url + '/' + id, dto);
  }

  getFlyers(params: PageParams & { user: string; state: UserFlyerFilter }) {
    return this.http.get<PageResponseDto<ExchangeFlyerDto>>(this.url, { params: { ...params } });
  }
}
