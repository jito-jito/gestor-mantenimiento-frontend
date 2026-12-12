import { Routes } from '@angular/router';

export const AVISOS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/avisos-page').then((m) => m.AvisosPage) },
];
