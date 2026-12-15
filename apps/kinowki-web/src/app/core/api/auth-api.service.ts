import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type { AuthRequests, UserDto } from '@kinowki/shared';
import { apiUrl } from './api-url';

interface AuthMessage {
  message: string;
}

@Service()
export class AuthApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('auth');

  check() {
    return this.http.get<UserDto>(this.url + '/check');
  }

  login(email: string, password: string) {
    return this.http.post<{ user: UserDto }>(this.url + '/login', { email, password } satisfies AuthRequests['login']);
  }

  logout() {
    return this.http.post<void>(this.url + '/logout', {});
  }

  register(email: string, password: string, name: string) {
    return this.http.post<AuthMessage>(this.url + '/register', {
      email,
      password,
      name,
    } satisfies AuthRequests['register']);
  }

  resendActivation(email: string) {
    return this.http.post<AuthMessage>(this.url + '/resend-activation', {
      email,
    } satisfies AuthRequests['resendActivation']);
  }

  activate(token: string) {
    return this.http.post<AuthMessage>(this.url + '/activate', { token } satisfies AuthRequests['activate']);
  }

  requestResetPassword(email: string) {
    return this.http.post<AuthMessage>(this.url + '/request-password-reset', {
      email,
    } satisfies AuthRequests['requestReset']);
  }

  resetPassword(token: string, newPassword: string) {
    return this.http.post<AuthMessage>(this.url + '/reset-password', {
      token,
      newPassword,
    } satisfies AuthRequests['reset']);
  }
}
