import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role } from '../../shared/models/api';
import { AuthService, homeForRole } from './auth.service';

/** Requires a session. Without one, sends the user to the login screen. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? true : inject(Router).createUrlTree(['/login']);
};

/**
 * Hides routes the role cannot use. This is user experience only:
 * every API call is still authorized by the backend (deny by default).
 */
export function roleGuard(...roles: Role[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/login']);
    }
    return auth.hasRole(...roles) ? true : router.createUrlTree(['/acceso-denegado']);
  };
}

/** Redirects the empty path to the landing page of the current role. */
export const homeRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const role = auth.role();
  return inject(Router).createUrlTree([role ? homeForRole(role) : '/login']);
};
