import { Routes } from '@angular/router';

export const PREVENTIVOS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/preventivos-page').then((m) => m.PreventivosPage),
  },
  {
    path: 'ejecuciones/:id',
    loadComponent: () => import('./pages/ejecucion-detail').then((m) => m.EjecucionDetail),
  },
];
