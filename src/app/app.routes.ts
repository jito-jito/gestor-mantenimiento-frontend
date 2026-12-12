import { Route, Routes } from '@angular/router';
import { authGuard, homeRedirectGuard, roleGuard } from './core/auth/role.guard';
import { NAV_ITEMS } from './core/layout/nav-items';
import { Role } from './shared/models/api';

const placeholder = () =>
  import('./features/en-construccion/en-construccion').then((m) => m.EnConstruccion);

/** Built features: menu path → lazy routes. The role rules come from NAV_ITEMS. */
const FEATURES: Record<string, Route['loadChildren']> = {
  '/panel': () => import('./features/panel/panel.routes').then((m) => m.PANEL_ROUTES),
  '/mis-tareas': () =>
    import('./features/mis-tareas/mis-tareas.routes').then((m) => m.MIS_TAREAS_ROUTES),
  '/incidencias': () =>
    import('./features/incidencias/incidencias.routes').then((m) => m.INCIDENCIAS_ROUTES),
  '/preventivos': () =>
    import('./features/preventivos/preventivos.routes').then((m) => m.PREVENTIVOS_ROUTES),
  '/activos': () => import('./features/activos/activos.routes').then((m) => m.ACTIVOS_ROUTES),
  '/sitios': () => import('./features/sitios/sitios.routes').then((m) => m.SITIOS_ROUTES),
  '/repuestos': () =>
    import('./features/repuestos/repuestos.routes').then((m) => m.REPUESTOS_ROUTES),
  '/usuarios': () => import('./features/usuarios/usuarios.routes').then((m) => m.USUARIOS_ROUTES),
  '/reportes': () => import('./features/reportes/reportes.routes').then((m) => m.REPORTES_ROUTES),
  '/avisos': () => import('./features/avisos/avisos.routes').then((m) => m.AVISOS_ROUTES),
  '/auditoria': () =>
    import('./features/auditoria/auditoria.routes').then((m) => m.AUDITORIA_ROUTES),
};

const featureScreens: Routes = NAV_ITEMS.filter((item) => FEATURES[item.path]).map((item) => ({
  path: item.path.slice(1),
  canActivate: [roleGuard(...(item.roles as Role[]))],
  loadChildren: FEATURES[item.path],
}));

/** Screens of the navigation map that are still placeholders, protected by the same role rules. */
const pendingScreens = NAV_ITEMS.filter((item) => !FEATURES[item.path]).map((item) => ({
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
      ...featureScreens,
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
