import { Routes } from '@angular/router';
import { authGuard, homeRedirectGuard, roleGuard } from './core/auth/role.guard';
import { NAV_ITEMS } from './core/layout/nav-items';
import { Role } from './shared/models/api';

const placeholder = () =>
  import('./features/en-construccion/en-construccion').then((m) => m.EnConstruccion);

/** Screens of the navigation map that are still placeholders, protected by the same role rules. */
const pendingScreens = NAV_ITEMS.filter((item) => item.path !== '/activos').map((item) => ({
  path: item.path.slice(1),
  canActivate: [roleGuard(...(item.roles as Role[]))],
  loadComponent: placeholder,
  data: { title: item.label, rf: item.rf },
}));

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./core/auth/login').then((m) => m.Login) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', canActivate: [homeRedirectGuard], children: [] },
      {
        path: 'activos',
        canActivate: [roleGuard('ADMIN', 'TECHNICIAN', 'AUDITOR')],
        loadChildren: () =>
          import('./features/activos/activos.routes').then((m) => m.ACTIVOS_ROUTES),
      },
      ...pendingScreens,
      {
        path: 'acceso-denegado',
        loadComponent: () =>
          import('./features/acceso-denegado/acceso-denegado').then((m) => m.AccesoDenegado),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
