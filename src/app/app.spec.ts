import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AuthService, homeForRole } from './core/auth/auth.service';
import { toProblem } from './core/http/interceptors';
import { NAV_ITEMS } from './core/layout/nav-items';

describe('AuthService', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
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
