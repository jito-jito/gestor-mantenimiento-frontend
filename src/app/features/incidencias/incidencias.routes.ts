import { Routes } from '@angular/router';
import { roleGuard } from '../../core/auth/role.guard';

export const INCIDENCIAS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/incidencias-page').then((m) => m.IncidenciasPage),
  },
  {
    path: 'nueva',
    canActivate: [roleGuard('ADMIN', 'TECHNICIAN')],
    loadComponent: () => import('./pages/incidencia-nueva').then((m) => m.IncidenciaNueva),
  },
  {
    path: ':id',
    loadComponent: () => import('./pages/incidencia-detail').then((m) => m.IncidenciaDetail),
  },
];
