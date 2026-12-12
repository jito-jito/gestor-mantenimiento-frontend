/** Paginated response shared by every list endpoint (offset based, bounded). */
export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

/** Normalized RFC 9457 problem details. */
export interface Problem {
  status: number;
  title: string;
  detail?: string;
  /** Field-level validation messages, when the API returns them (400/422). */
  errors?: Record<string, string[]>;
  requestId?: string;
}

export type Role = 'ADMIN' | 'TECHNICIAN' | 'AUDITOR';

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrador de planta',
  TECHNICIAN: 'Técnico',
  AUDITOR: 'Auditor',
};
