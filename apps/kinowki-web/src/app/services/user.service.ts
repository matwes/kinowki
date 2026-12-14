import { Injectable } from '@angular/core';
import { finalize, map, type Observable, of, shareReplay, tap } from 'rxjs';

import type { CreateUserDto, UpdateUserDto, UserDto } from '@kinowki/shared';

import { CrudService } from './crud.service';

interface UserSettings {
  name: string;
  email: string;
  city: string;
}

@Injectable({
  providedIn: 'root',
})
export class UserService extends CrudService<UserDto, CreateUserDto, UpdateUserDto> {
  name = 'user';

  private names?: Map<string, string>;
  private pending?: Observable<{ users: UserDto[]; names: Map<string, string> }>;

  // The table and every visible flyer popover can request the directory together.
  private directory() {
    return (this.pending ??= this.getAll().pipe(
      map(({ data: users }) => ({ users, names: new Map(users.map((user) => [user._id, user.name])) })),
      tap(({ names }) => (this.names = names)),
      finalize(() => (this.pending = undefined)),
      shareReplay({ bufferSize: 1, refCount: true })
    ));
  }

  getCollectors() {
    return this.directory().pipe(map(({ users }) => users));
  }

  getUserMap() {
    return this.names ? of(this.names) : this.directory().pipe(map(({ names }) => names));
  }

  getMe() {
    return this.httpClient.get<{ message: string; data: UserSettings }>(`${this.url}/me`);
  }

  updateMe(updateDto: Partial<UserSettings>) {
    return this.httpClient.put<{ message: string }>(`${this.url}/me`, updateDto);
  }
}
