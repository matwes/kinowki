import { effect, inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';

import { SessionService } from './session.service';

export type Access = 'member' | 'admin';

export function allowed(session: SessionService, access: Access) {
  return access === 'admin' ? session.isAdmin() : session.isLoggedIn();
}

export function requireSession(access: Access) {
  const guard: CanActivateFn = () => allowed(inject(SessionService), access) || inject(Router).parseUrl('/ulotki');
  return { data: { access }, canActivate: [guard] };
}

// Route guards run on navigation only. Recheck the open page on logout or session expiry.
export function initializeSession() {
  const session = inject(SessionService);
  const router = inject(Router);
  effect(() => {
    if (!router.lastSuccessfulNavigation()) return;
    const access = router.routerState.snapshot.root.firstChild?.data['access'];
    if ((access === 'admin' || access === 'member') && !allowed(session, access)) {
      void router.navigateByUrl('/ulotki', { replaceUrl: true });
    }
  });
  return session.restoreSession();
}
