import { Role } from '../../shared/models/api';

export interface NavItem {
  path: string;
  label: string;
  roles: Role[];
  /** Functional requirement served by the screen. */
  rf?: string;
}

/** Side menu, in the order of the navigation map. Each role only sees its items. */
export const NAV_ITEMS: NavItem[] = [
  { path: '/panel', label: 'Panel de control', roles: ['ADMIN'] },
  { path: '/mis-tareas', label: 'Mis tareas', roles: ['TECHNICIAN'] },
  {
    path: '/incidencias',
    label: 'Incidencias',
    roles: ['ADMIN', 'TECHNICIAN', 'AUDITOR'],
    rf: 'RF-02',
  },
  {
    path: '/preventivos',
    label: 'Mantenimiento preventivo',
    roles: ['ADMIN', 'TECHNICIAN', 'AUDITOR'],
    rf: 'RF-07',
  },
  { path: '/activos', label: 'Activos', roles: ['ADMIN', 'TECHNICIAN', 'AUDITOR'], rf: 'RF-01' },
  { path: '/sitios', label: 'Sitios', roles: ['ADMIN', 'TECHNICIAN'], rf: 'RF-10' },
  { path: '/repuestos', label: 'Repuestos e insumos', roles: ['ADMIN', 'TECHNICIAN'], rf: 'RF-08' },
  { path: '/reportes', label: 'Reportes e indicadores', roles: ['ADMIN', 'AUDITOR'], rf: 'RF-04' },
  { path: '/avisos', label: 'Avisos por correo', roles: ['ADMIN'], rf: 'RF-05' },
  { path: '/usuarios', label: 'Usuarios', roles: ['ADMIN'], rf: 'RF-06' },
  { path: '/auditoria', label: 'Auditoría', roles: ['ADMIN', 'AUDITOR'] },
];
