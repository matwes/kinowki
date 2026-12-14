import { Injectable } from '@angular/core';
import { finalize, map, type Observable, of, shareReplay, tap } from 'rxjs';

import type {
  CollectorDto,
  CreateUserDto,
  PageResponseDto,
  UpdateUserDto,
  UserDto,
  UserNameDto,
} from '@kinowki/shared';

import { CrudService } from './crud.service';

type UserSettings = Pick<UserDto, 'name' | 'email' | 'city'>;

interface Directory<T extends UserNameDto> {
  users: T[];
  names: Map<string, string>;
}

@Injectable({
  providedIn: 'root',
})
export class UserService extends CrudService<UserDto, CreateUserDto, UpdateUserDto, CollectorDto> {
  name = 'user';

  private names?: Map<string, string>;
  private pending?: Observable<Directory<UserNameDto>>;

  // Popovers share one map, including when the exchange page is still loading.
  private directory<T extends UserNameDto>(pages: Observable<PageResponseDto<T>>) {
    const request = pages.pipe(
      map(({ data: users }) => ({ users, names: new Map(users.map(({ _id, name }) => [_id, name])) })),
      tap(({ names }) => {
        if (this.pending === request) this.names = names;
      }),
      finalize(() => {
        if (this.pending === request) this.pending = undefined;
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );
    this.pending = request;
    return request;
  }

  getCollectors() {
    return this.directory(this.getAll()).pipe(map(({ users }) => users));
  }

  getUserMap() {
    if (this.names) return of(this.names);
    const directory = this.pending ?? this.directory(this.getPages<UserNameDto>(this.url + '/names'));
    return directory.pipe(map(({ names }) => names));
  }

  getMe() {
    return this.httpClient.get<{ message: string; data: UserSettings }>(`${this.url}/me`);
  }

  updateMe(updateDto: Pick<UpdateUserDto, 'name' | 'city'>) {
    return this.httpClient.put<{ message: string }>(`${this.url}/me`, updateDto);
  }
}
