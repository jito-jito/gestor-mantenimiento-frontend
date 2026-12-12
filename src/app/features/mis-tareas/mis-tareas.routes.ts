import { Routes } from '@angular/router';

export const MIS_TAREAS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/mis-tareas-page').then((m) => m.MisTareasPage) },
];
