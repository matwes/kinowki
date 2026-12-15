import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import type { UserDto } from '@kinowki/shared';
import { apiUrl } from './api-url';

interface AuthMessage {
  message: string;
}

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('auth');

  check() {
    return this.http.get<UserDto>(this.url + '/check');
  }

  login(email: string, password: string) {
    return this.http.post<{ user: UserDto }>(this.url + '/login', { email, password });
  }

  logout() {
    return this.http.post<void>(this.url + '/logout', {});
  }

  register(email: string, password: string, name: string) {
    return this.http.post<AuthMessage>(this.url + '/register', { email, password, name });
  }

  activate(token: string) {
    return this.http.post<AuthMessage>(this.url + '/activate', { token });
  }

  requestResetPassword(email: string) {
    return this.http.post<AuthMessage>(this.url + '/request-password-reset', { email });
  }

  resetPassword(token: string, newPassword: string) {
    return this.http.post<AuthMessage>(this.url + '/reset-password', { token, newPassword });
  }
}
