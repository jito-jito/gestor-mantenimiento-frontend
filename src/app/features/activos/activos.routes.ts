import { Routes } from '@angular/router';

export const ACTIVOS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/activos-page').then((m) => m.ActivosPage) },
  {
    path: ':id',
    loadComponent: () => import('./pages/activo-detail').then((m) => m.ActivoDetail),
  },
];
