import { Injectable, computed, inject, signal } from '@angular/core';
import { AccountInfo } from '@azure/msal-browser';
import { Role } from '../../shared/models/api';
import { RUNTIME_CONFIG } from '../config/runtime-config';
import { ENTRA_SESSION } from './entra-session';

export interface SessionUser {
  id: string;
  displayName: string;
  role: Role;
  email?: string;
}

const DEMO_USERS: Record<Role, SessionUser> = {
  ADMIN: {
    id: 'demo-admin',
    displayName: 'Ana Rojas',
    role: 'ADMIN',
    email: 'ana.rojas@demo.local',
  },
  TECHNICIAN: {
    id: 'demo-tech',
    displayName: 'Luis Pérez',
    role: 'TECHNICIAN',
    email: 'luis.perez@demo.local',
  },
  AUDITOR: {
    id: 'demo-auditor',
    displayName: 'Carla Soto',
    role: 'AUDITOR',
    email: 'carla.soto@demo.local',
  },
};

/** Most privileged first: a user with several App Roles gets the first one listed. */
const ROLE_PRIORITY: Role[] = ['ADMIN', 'TECHNICIAN', 'AUDITOR'];

const STORAGE_KEY = 'gm.demoRole';

/**
 * The signed-in user. It is NOT authorization: the backend decides (deny by default).
 *
 * - `entra` mode: Microsoft Entra ID through MSAL. The role comes from the App Roles in the
 *   ID token (`roles` claim). An account without an App Role has no session here.
 * - `demo` mode: the "Ver como" login of the mockup, for development and the local Docker
 *   environment. Only works with services running AUTH_MODE=demo.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly config = inject(RUNTIME_CONFIG);
  private readonly entra = inject(ENTRA_SESSION, { optional: true });

  readonly mode = this.config.authMode;
  private readonly current = signal<SessionUser | null>(
    this.mode === 'entra' ? fromAccount(this.entra?.account ?? null) : this.restoreDemo(),
  );

  readonly user = this.current.asReadonly();
  readonly role = computed(() => this.current()?.role ?? null);
  readonly isAuthenticated = computed(() => this.current() !== null);
  /** Signed in with Microsoft but without an App Role assigned in the application. */
  readonly accountWithoutRole =
    this.mode === 'entra' && this.entra?.account != null && this.current() === null
      ? (this.entra.account.username ?? '')
      : null;

  /** Sends the browser to the Microsoft sign-in page; it comes back to the app root. */
  async signIn(): Promise<void> {
    if (!this.entra) {
      return;
    }
    await this.entra.client.loginRedirect({
      scopes: [this.entra.apiScope],
      prompt: 'select_account',
    });
  }

  signInAs(role: Role): void {
    if (this.mode !== 'demo') {
      return;
    }
    this.current.set(DEMO_USERS[role]);
    try {
      sessionStorage.setItem(STORAGE_KEY, role);
    } catch {
      // Storage unavailable (private mode): the session lives in memory only.
    }
  }

  signOut(): void {
    this.current.set(null);
    if (this.entra) {
      void this.entra.client.logoutRedirect({ account: this.entra.account });
      return;
    }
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

  private restoreDemo(): SessionUser | null {
    try {
      const role = sessionStorage.getItem(STORAGE_KEY) as Role | null;
      return role && role in DEMO_USERS ? DEMO_USERS[role] : null;
    } catch {
      return null;
    }
  }
}

function fromAccount(account: AccountInfo | null): SessionUser | null {
  const claims = account?.idTokenClaims;
  const roles = Array.isArray(claims?.roles) ? claims.roles : [];
  const role = ROLE_PRIORITY.find((r) => roles.includes(r));
  if (!account || !role) {
    return null;
  }
  return {
    id: claims?.oid ?? account.localAccountId,
    displayName: account.name ?? account.username,
    role,
  };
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
