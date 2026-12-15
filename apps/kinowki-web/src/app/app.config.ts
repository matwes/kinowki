import { DatePipe, registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import localePl from '@angular/common/locales/pl';
import { type ApplicationConfig, inject, LOCALE_ID, provideAppInitializer } from '@angular/core';
import { provideRouter } from '@angular/router';
import Aura from '@openng/optimus-ui-themes/aura';
import { provideOptimus } from '@openng/optimus-ui/config';

import { appRoutes } from './app.routes';
import { SessionService } from './core/auth/session.service';
import { flyerPassportInterceptor } from './core/interceptors/flyer-passport.interceptor';
import { sessionInterceptor } from './core/interceptors/session.interceptor';

registerLocaleData(localePl);

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(withXhr(), withInterceptors([sessionInterceptor, flyerPassportInterceptor])),
    provideRouter(appRoutes),
    provideAppInitializer(() => inject(SessionService).restoreSession()),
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
