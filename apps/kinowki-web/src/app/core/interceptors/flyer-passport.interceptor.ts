import { HttpEventType, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';

import { FlyerApiService } from '../api/flyer-api.service';
import { changesFlyerPassport } from '../api/flyer-passport-cache';

export const flyerPassportInterceptor: HttpInterceptorFn = (req, next) => {
  if (!changesFlyerPassport(req.method, req.url)) return next(req);

  const flyers = inject(FlyerApiService);
  return next(req).pipe(
    tap((event) => {
      if (event.type === HttpEventType.Response && event.ok) flyers.invalidatePassports();
    })
  );
};
