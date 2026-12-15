import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { SessionService } from '../auth/session.service';

export const sessionInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl + '/')) return next(req);

  const expire = inject(SessionService).expiryHandler();
  return next(req.clone({ withCredentials: true })).pipe(
    tap({
      error: (error: unknown) => {
        if (
          error instanceof HttpErrorResponse &&
          error.status === 401 &&
          req.url !== environment.apiUrl + '/auth/login' &&
          req.url !== environment.apiUrl + '/auth/check'
        ) {
          expire();
        }
      },
    })
  );
};
