import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, of, switchMap, tap, timeout } from 'rxjs';

import type { UserDto } from '@kinowki/shared';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl + '/auth';
  private readonly user = signal<UserDto | null>(null);

  readonly isLoggedIn = computed(() => this.user() !== null);
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly userName = computed(() => this.user()?.name);

  restoreSession() {
    // Remove credentials left by the former bearer-token client.
    try {
      localStorage.removeItem('auth');
    } catch {
      // Storage may be disabled by the browser.
    }
    return this.http.get<UserDto>(this.url + '/check').pipe(
      timeout(10000),
      tap((user) => this.user.set(user)),
      catchError(() => of(null))
    );
  }

  login(email: string, password: string) {
    return this.http
      .post<{ user: UserDto }>(this.url + '/login', { email, password })
      .pipe(tap(({ user }) => this.user.set(user)));
  }

  logout() {
    return this.http.post<void>(this.url + '/logout', {}).pipe(tap(() => this.clearSession()));
  }

  clearSession() {
    this.user.set(null);
  }

  register(email: string, password: string, name: string) {
    return this.http.post<{ message: string }>(this.url + '/register', { email, password, name });
  }

  requestResetPassword(email: string) {
    return this.http.post<{ message: string }>(this.url + '/request-password-reset', { email });
  }

  resetPassword(token: string, newPassword: string) {
    return this.http
      .post<{ message: string }>(this.url + '/reset-password', { token, newPassword })
      .pipe(switchMap(() => (this.isLoggedIn() ? this.restoreSession() : of(null))));
  }
}
