import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import type {
  ApiResponseDto,
  CollectorDto,
  PageResponseDto,
  UpdateProfileDto,
  UserNameDto,
  UserSettingsDto,
} from '@kinowki/shared';

import { apiUrl } from './api-url';
import { allPages, queryParams } from './pagination';

@Injectable({ providedIn: 'root' })
export class UserApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('user');

  getCollectors() {
    return allPages((page) => this.http.get<PageResponseDto<CollectorDto>>(this.url, { params: queryParams(page) }));
  }

  getNames() {
    return allPages((page) =>
      this.http.get<PageResponseDto<UserNameDto>>(this.url + '/names', { params: queryParams(page) })
    );
  }

  getMe() {
    return this.http.get<ApiResponseDto<UserSettingsDto>>(this.url + '/me');
  }

  updateMe(input: UpdateProfileDto) {
    return this.http.put<{ message: string }>(this.url + '/me', input);
  }
}
