import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AccountInfo } from '@azure/msal-browser';
import { AuthService, homeForRole } from './core/auth/auth.service';
import { ENTRA_SESSION, EntraSession } from './core/auth/entra-session';
import { RUNTIME_CONFIG, RuntimeConfig } from './core/config/runtime-config';
import { toProblem } from './core/http/interceptors';
import { NAV_ITEMS } from './core/layout/nav-items';

const entraIds = { clientId: 'c', tenantId: 't', apiScope: 'api://c/access_as_user' };
const demoConfig: RuntimeConfig = { authMode: 'demo', entra: entraIds };
const entraConfig: RuntimeConfig = { authMode: 'entra', entra: entraIds };

function entraSessionWith(roles: string[] | undefined): EntraSession {
  const account = {
    username: 'tecnico.demo@gestormantg17.onmicrosoft.com',
    name: 'Técnico de prueba',
    localAccountId: 'local-1',
    idTokenClaims: { oid: 'oid-1', roles },
  } as unknown as AccountInfo;
  return { client: {} as EntraSession['client'], account, apiScope: entraIds.apiScope };
}

describe('AuthService (demo mode)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [{ provide: RUNTIME_CONFIG, useValue: demoConfig }],
    });
  });

  it('starts without a session', () => {
    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(false);
  });

  it('signs in with a demo role and checks roles', () => {
    const auth = TestBed.inject(AuthService);
    auth.signInAs('TECHNICIAN');
    expect(auth.role()).toBe('TECHNICIAN');
    expect(auth.hasRole('ADMIN')).toBe(false);
    expect(auth.hasRole('ADMIN', 'TECHNICIAN')).toBe(true);
  });

  it('clears the session on sign out', () => {
    const auth = TestBed.inject(AuthService);
    auth.signInAs('ADMIN');
    auth.signOut();
    expect(auth.user()).toBeNull();
  });
});

describe('AuthService (entra mode)', () => {
  function authWith(session: EntraSession | null): AuthService {
    TestBed.configureTestingModule({
      providers: [
        { provide: RUNTIME_CONFIG, useValue: entraConfig },
        { provide: ENTRA_SESSION, useValue: session },
      ],
    });
    return TestBed.inject(AuthService);
  }

  it('takes the role and the user from the ID token', () => {
    const auth = authWith(entraSessionWith(['TECHNICIAN']));
    expect(auth.user()).toEqual({
      id: 'oid-1',
      displayName: 'Técnico de prueba',
      role: 'TECHNICIAN',
    });
  });

  it('uses the most privileged App Role when there are several', () => {
    expect(authWith(entraSessionWith(['AUDITOR', 'ADMIN'])).role()).toBe('ADMIN');
  });

  it('has no session for an account without an App Role, and says so', () => {
    const auth = authWith(entraSessionWith(undefined));
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.accountWithoutRole).toBe('tecnico.demo@gestormantg17.onmicrosoft.com');
  });

  it('ignores the demo login', () => {
    const auth = authWith(null);
    auth.signInAs('ADMIN');
    expect(auth.isAuthenticated()).toBe(false);
  });
});

describe('homeForRole', () => {
  it('sends each role to its landing page', () => {
    expect(homeForRole('ADMIN')).toBe('/panel');
    expect(homeForRole('TECHNICIAN')).toBe('/mis-tareas');
    expect(homeForRole('AUDITOR')).toBe('/reportes');
  });
});

describe('NAV_ITEMS', () => {
  it('hides user and notification management from technicians and auditors', () => {
    const restricted = NAV_ITEMS.filter(
      (item) => item.path === '/usuarios' || item.path === '/avisos',
    );
    for (const item of restricted) {
      expect(item.roles).toEqual(['ADMIN']);
    }
  });
});

describe('toProblem', () => {
  it('keeps the title and detail of a problem+json response', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: { title: 'Conflicto de versión', detail: 'El activo cambió' },
      headers: new HttpHeaders({ 'X-Request-Id': 'abc-123' }),
    });
    expect(toProblem(error)).toEqual({
      status: 409,
      title: 'Conflicto de versión',
      detail: 'El activo cambió',
      errors: undefined,
      requestId: 'abc-123',
    });
  });

  it('uses a Spanish fallback when the server sends no body', () => {
    const problem = toProblem(new HttpErrorResponse({ status: 503 }));
    expect(problem.title).toBe('El servicio no está disponible. Intenta nuevamente');
  });

  it('reports a network failure as status 0', () => {
    expect(toProblem(new HttpErrorResponse({ status: 0 })).title).toBe(
      'No se pudo conectar con el servidor',
    );
  });
});
