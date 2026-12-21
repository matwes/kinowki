import { computed, DestroyRef, inject, Service, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { of, type Subscription, switchMap, tap } from 'rxjs';

import type { UserDto } from '@kinowki/shared';
import { AuthApiService } from '../api/auth-api.service';
import { UserDirectoryService } from '../user-directory.service';
import { checkSession } from './session-check';
import { connectSessionTabs } from './session-tabs';

@Service()
export class SessionService {
  private readonly api = inject(AuthApiService);
  private readonly directory = inject(UserDirectoryService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notifyTabs = connectSessionTabs(() => this.refresh());
  private readonly user = signal<UserDto | null>(null);
  private readonly phase = signal<'checking' | 'ready' | 'unavailable'>('checking');
  private pending?: Subscription;
  private revision = 0;

  readonly ready = computed(() => this.phase() === 'ready');
  readonly ready$ = toObservable(this.ready);
  readonly unavailable = computed(() => this.phase() === 'unavailable');
  readonly userId = computed(() => this.user()?._id ?? null);
  readonly isLoggedIn = computed(() => this.user() !== null);
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly colorFlyerTiles = computed(() => this.user()?.colorFlyerTiles ?? true);
  readonly userEmail = computed(() => this.user()?.email);
  readonly userName = computed(() => this.user()?.name);

  restoreSession() {
    // Remove credentials left by the former bearer-token client.
    try {
      localStorage.removeItem('auth');
    } catch {
      // Storage may be disabled by the browser.
    }
    this.refresh();
  }

  retry() {
    if (this.unavailable()) this.refresh();
  }

  login(email: string, password: string) {
    return this.api.login(email, password).pipe(tap(({ user }) => this.changeSession(user)));
  }

  logout() {
    return this.api.logout().pipe(tap(() => this.changeSession(null)));
  }

  resetPassword(token: string, newPassword: string) {
    // Resetting another account's password must keep the active session.
    return this.api
      .resetPassword(token, newPassword)
      .pipe(switchMap(() => (this.isLoggedIn() ? this.check() : of(null))));
  }

  updateProfile({ name, city, colorFlyerTiles }: Pick<UserDto, 'name' | 'city' | 'colorFlyerTiles'>) {
    if (this.userName() !== name) this.directory.invalidate();
    this.user.update((user) => user && { ...user, name, city, colorFlyerTiles });
  }

  // A delayed 401 from a previous session must not sign out a newly logged-in user.
  expiryHandler() {
    const revision = this.revision;
    return () => {
      if (this.revision === revision && this.ready() && this.isLoggedIn()) this.changeSession(null);
    };
  }

  private refresh() {
    this.pending?.unsubscribe();
    this.revision++;
    this.phase.set('checking');
    this.pending = this.check().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  private check() {
    const revision = this.revision;
    return checkSession(this.api.check()).pipe(
      tap((user) => {
        if (this.revision !== revision) return;
        if (user === 'unavailable') this.phase.set('unavailable');
        else if (!user && this.ready() && this.isLoggedIn()) this.changeSession(null);
        else this.setSession(user);
      })
    );
  }

  private changeSession(user: UserDto | null) {
    this.setSession(user);
    this.notifyTabs();
  }

  private setSession(user: UserDto | null) {
    if (this.userId() !== (user?._id ?? null)) this.directory.invalidate();
    this.revision++;
    this.user.set(user);
    this.phase.set('ready');
  }
}
