import { Injectable, computed, signal } from '@angular/core';
import { Role } from '../../shared/models/api';

export interface SessionUser {
  id: string;
  displayName: string;
  role: Role;
}

const DEMO_USERS: Record<Role, SessionUser> = {
  ADMIN: { id: 'demo-admin', displayName: 'Ana Rojas', role: 'ADMIN' },
  TECHNICIAN: { id: 'demo-tech', displayName: 'Luis Pérez', role: 'TECHNICIAN' },
  AUDITOR: { id: 'demo-auditor', displayName: 'Carla Soto', role: 'AUDITOR' },
};

const STORAGE_KEY = 'gm.demoRole';

/**
 * Session for development and the course demo while the Entra ID tenant is pending.
 * It plays the "Ver como" role of the mockup. It is NOT authorization: the backend decides.
 * When Entra ID is ready, MSAL replaces this service behind the same public API.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly current = signal<SessionUser | null>(this.restore());

  readonly user = this.current.asReadonly();
  readonly role = computed(() => this.current()?.role ?? null);
  readonly isAuthenticated = computed(() => this.current() !== null);

  signInAs(role: Role): void {
    this.current.set(DEMO_USERS[role]);
    try {
      sessionStorage.setItem(STORAGE_KEY, role);
    } catch {
      // Storage unavailable (private mode): the session lives in memory only.
    }
  }

  signOut(): void {
    this.current.set(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clean.
    }
  }

  hasRole(...roles: Role[]): boolean {
    const role = this.role();
    return role !== null && roles.includes(role);
  }

  private restore(): SessionUser | null {
    try {
      const role = sessionStorage.getItem(STORAGE_KEY) as Role | null;
      return role && role in DEMO_USERS ? DEMO_USERS[role] : null;
    } catch {
      return null;
    }
  }
}

/** Landing route for each role, as defined in the navigation map. */
export function homeForRole(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return '/panel';
    case 'TECHNICIAN':
      return '/mis-tareas';
    case 'AUDITOR':
      return '/reportes';
  }
}
