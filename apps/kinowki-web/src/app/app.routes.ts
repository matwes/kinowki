import { inject } from '@angular/core';
import { type RedirectFunction, type Route, Router } from '@angular/router';

import { requireSession } from './core/auth/session.guard';
import { HomeComponent } from './pages/home';

function redirectToAdmin(section: 'grupy' | 'tagi'): RedirectFunction {
  return ({ queryParams, fragment }) =>
    inject(Router).createUrlTree(['/admin', section], { queryParams, fragment: fragment ?? undefined });
}

export const appRoutes: Route[] = [
  { path: '', component: HomeComponent },
  { path: 'ulotki', loadComponent: () => import('./pages/flyers').then((m) => m.FlyersComponent) },
  { path: 'filmy', loadComponent: () => import('./pages/films').then((m) => m.FilmsComponent) },
  { path: 'film/:id', loadComponent: () => import('./pages/film').then((m) => m.FilmComponent) },
  { path: 'premiery', loadComponent: () => import('./pages/releases').then((m) => m.ReleasesComponent) },
  { path: 'dystrybutorzy', loadComponent: () => import('./pages/distributors').then((m) => m.DistributorsComponent) },
  {
    path: 'kolekcja',
    ...requireSession('member'),
    loadComponent: () => import('./pages/collection').then((m) => m.CollectionComponent),
  },
  { path: 'wymiana', loadComponent: () => import('./pages/exchange').then((m) => m.ExchangeComponent) },
  {
    path: 'admin',
    ...requireSession('admin'),
    loadComponent: () => import('./pages/admin').then((m) => m.AdminComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: redirectToAdmin('grupy') },
      { path: 'grupy', loadComponent: () => import('./pages/film-groups').then((m) => m.FilmGroupsComponent) },
      { path: 'tagi', loadComponent: () => import('./pages/tags').then((m) => m.TagsComponent) },
      {
        path: 'kontrola',
        loadComponent: () =>
          import('./pages/catalog-audit/catalog-audit.component').then((m) => m.CatalogAuditComponent),
      },
      { path: 'rozmiary', loadComponent: () => import('./pages/flyer-sizes').then((m) => m.FlyerSizesComponent) },
    ],
  },
  { path: 'kontakt', loadComponent: () => import('./pages/contact').then((m) => m.ContactComponent) },
  {
    path: 'ustawienia',
    ...requireSession('member'),
    loadComponent: () => import('./pages/user-settings').then((m) => m.UserSettingsComponent),
  },
  { path: 'activate', loadComponent: () => import('./pages/activate').then((m) => m.ActivateComponent) },
  {
    path: 'reset-password',
    loadComponent: () => import('./pages/reset-password').then((m) => m.ResetPasswordComponent),
  },
  { path: '**', redirectTo: '' },
];
