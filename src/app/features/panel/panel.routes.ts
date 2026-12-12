import { Routes } from '@angular/router';

export const PANEL_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/panel-page').then((m) => m.PanelPage) },
];
