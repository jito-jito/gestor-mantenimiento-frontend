import { Routes } from '@angular/router';

export const SITIOS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/sitios-page').then((m) => m.SitiosPage) },
];
