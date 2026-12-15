import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, of, switchMap, tap, timeout } from 'rxjs';

import type { UserDto } from '@kinowki/shared';
import { AuthApiService } from '../api/auth-api.service';
import { UserDirectoryService } from '../user-directory.service';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly api = inject(AuthApiService);
  private readonly directory = inject(UserDirectoryService);
  private readonly user = signal<UserDto | null>(null);
  private revision = 0;

  readonly userId = computed(() => this.user()?._id ?? null);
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
    return this.checkSession();
  }

  login(email: string, password: string) {
    return this.api.login(email, password).pipe(tap(({ user }) => this.setSession(user)));
  }

  logout() {
    return this.api.logout().pipe(tap(() => this.setSession(null)));
  }

  resetPassword(token: string, newPassword: string) {
    // Resetting another account's password must keep the active session.
    return this.api
      .resetPassword(token, newPassword)
      .pipe(switchMap(() => (this.isLoggedIn() ? this.checkSession() : of(null))));
  }

  updateProfile({ name, city }: Pick<UserDto, 'name' | 'city'>) {
    if (this.userName() !== name) this.directory.invalidate();
    this.user.update((user) => user && { ...user, name, city });
  }

  // A delayed 401 from a previous session must not sign out a newly logged-in user.
  expiryHandler() {
    const revision = this.revision;
    return () => {
      if (this.revision === revision) this.setSession(null);
    };
  }

  private checkSession() {
    const revision = this.revision;
    return this.api.check().pipe(
      timeout(10000),
      catchError(() => of(null)),
      tap((user) => {
        if (this.revision === revision) this.setSession(user);
      })
    );
  }

  private setSession(user: UserDto | null) {
    if (this.userId() !== (user?._id ?? null)) this.directory.invalidate();
    this.revision++;
    this.user.set(user);
  }
}
