import { Injectable } from '@angular/core';

import type { UserFlyerFilter, CreateUserFlyerDto, FlyerDto, UpdateUserFlyerDto, UserFlyerDto } from '@kinowki/shared';

import { CrudService } from './crud.service';

@Injectable({
  providedIn: 'root',
})
export class UserFlyerService extends CrudService<UserFlyerDto, CreateUserFlyerDto, UpdateUserFlyerDto> {
  name = 'user-flyer';

  getFlyers(params: { user: string; state: UserFlyerFilter; first: number; rows: number }) {
    return this.httpClient.get<{
      message: string;
      data: FlyerDto[];
      totalRecords: number;
    }>(this.url, { params });
  }
}
