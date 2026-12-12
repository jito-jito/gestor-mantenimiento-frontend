import { Routes } from '@angular/router';

export const REPUESTOS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/repuestos-page').then((m) => m.RepuestosPage) },
];
