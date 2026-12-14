import { DatePipe, registerLocaleData } from '@angular/common';
import { HttpErrorResponse, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import localePl from '@angular/common/locales/pl';
import { ApplicationConfig, inject, LOCALE_ID, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import Aura from '@openng/optimus-ui-themes/aura';
import { provideOptimus } from '@openng/optimus-ui/config';
import { catchError, throwError } from 'rxjs';

import { environment } from '../environments/environment';
import { appRoutes } from './app.routes';
import { AuthService } from './services';

registerLocaleData(localePl);

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withXhr(),
      withInterceptors([
        (req, next) => {
          if (!req.url.startsWith(environment.apiUrl + '/')) return next(req);

          const authService = inject(AuthService);
          return next(req.clone({ withCredentials: true })).pipe(
            catchError((error: HttpErrorResponse) => {
              if (error.status === 401 && req.url !== environment.apiUrl + '/auth/login') {
                authService.clearSession();
              }
              return throwError(() => error);
            })
          );
        },
      ])
    ),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(appRoutes),
    provideAppInitializer(() => inject(AuthService).restoreSession()),
    provideOptimus({
      theme: { preset: Aura, options: { darkModeSelector: '.darkmode' } },
      translation: {
        dayNames: ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'],
        dayNamesShort: ['niedz.', 'pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.'],
        dayNamesMin: ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So'],
        monthNames: [
          'styczeń',
          'luty',
          'marzec',
          'kwiecień',
          'maj',
          'czerwiec',
          'lipiec',
          'sierpień',
          'wrzesień',
          'październik',
          'listopad',
          'grudzień',
        ],
        monthNamesShort: ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'],
        today: 'Dziś',
        clear: 'Wyczyść',
        weekHeader: 'Tydz.',
        firstDayOfWeek: 1,
        dateFormat: 'dd.mm.yy',
      },
    }),
    { provide: LOCALE_ID, useValue: 'pl' },
    DatePipe,
  ],
};
