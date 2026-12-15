import { computed, effect, inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { filter, map, take } from 'rxjs';

import { SessionService } from './session.service';

export type Access = 'member' | 'admin';

export function allowed(session: SessionService, access: Access) {
  return access === 'admin' ? session.isAdmin() : session.isLoggedIn();
}

export function requireSession(access: Access) {
  const guard: CanActivateFn = () => {
    const session = inject(SessionService);
    const router = inject(Router);
    // Keep the requested URL while the user retries a failed session check.
    return session.ready$.pipe(
      filter(Boolean),
      take(1),
      map(() => allowed(session, access) || router.parseUrl('/ulotki'))
    );
  };
  return { data: { access }, canActivate: [guard] };
}

// Guards run on navigation only. Hide a protected view immediately when access is lost.
export function injectPageAccess() {
  const session = inject(SessionService);
  const router = inject(Router);
  const accessible = computed(() => {
    if (!session.ready() || !router.lastSuccessfulNavigation()) return true;
    const access = router.routerState.snapshot.root.firstChild?.data['access'];
    return (access !== 'admin' && access !== 'member') || allowed(session, access);
  });
  effect(() => {
    if (!accessible()) void router.navigateByUrl('/ulotki', { replaceUrl: true });
  });
  return accessible;
}
