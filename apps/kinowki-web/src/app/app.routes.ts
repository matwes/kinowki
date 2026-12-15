import type { Route } from '@angular/router';

import { requireSession } from './core/auth/session.guard';
import { HomeComponent } from './pages/home';

export const appRoutes: Route[] = [
  { path: '', component: HomeComponent },
  { path: 'ulotki', loadComponent: () => import('./pages/flyers').then((m) => m.FlyersComponent) },
  { path: 'filmy', loadComponent: () => import('./pages/films').then((m) => m.FilmsComponent) },
  { path: 'film/:id', loadComponent: () => import('./pages/film').then((m) => m.FilmComponent) },
  { path: 'premiery', loadComponent: () => import('./pages/releases').then((m) => m.ReleasesComponent) },
  { path: 'dystrybutorzy', loadComponent: () => import('./pages/distributors').then((m) => m.DistributorsComponent) },
  { path: 'wymiana', loadComponent: () => import('./pages/exchange').then((m) => m.ExchangeComponent) },
  {
    path: 'grupy',
    ...requireSession('admin'),
    loadComponent: () => import('./pages/film-groups').then((m) => m.FilmGroupsComponent),
  },
  {
    path: 'tagi',
    ...requireSession('admin'),
    loadComponent: () => import('./pages/tags').then((m) => m.TagsComponent),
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
