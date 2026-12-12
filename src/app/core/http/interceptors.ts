import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { Problem } from '../../shared/models/api';

/** Adds X-Request-Id to every call so errors can be traced across services. */
export const requestIdInterceptor: HttpInterceptorFn = (req, next) =>
  next(
    req.headers.has('X-Request-Id')
      ? req
      : req.clone({ setHeaders: { 'X-Request-Id': crypto.randomUUID() } }),
  );

/**
 * Sends the demo role while Entra ID is pending, so the services can apply RBAC.
 * With MSAL this is replaced by MsalInterceptor and the bearer token.
 */
export const demoRoleInterceptor: HttpInterceptorFn = (req, next) => {
  const user = inject(AuthService).user();
  if (!user) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { 'X-Demo-Role': user.role, 'X-Demo-User': user.id } }));
};

const FALLBACK_TITLES: Record<number, string> = {
  0: 'No se pudo conectar con el servidor',
  401: 'Tu sesión expiró',
  403: 'No tienes permiso para esta acción',
  404: 'El recurso no existe o no está visible para ti',
  409: 'Otra persona modificó este registro. Recarga y vuelve a aplicar tus cambios',
  429: 'Demasiadas solicitudes. Intenta en unos segundos',
  503: 'El servicio no está disponible. Intenta nuevamente',
};

/** Normalizes any HTTP error (problem+json or not) into a typed Problem. */
export function toProblem(error: HttpErrorResponse): Problem {
  const body = (
    typeof error.error === 'object' && error.error !== null ? error.error : {}
  ) as Partial<Problem> & {
    errors?: Record<string, string[]>;
  };
  return {
    status: error.status,
    title: body.title ?? FALLBACK_TITLES[error.status] ?? 'Ocurrió un error inesperado',
    detail: body.detail,
    errors: body.errors,
    requestId: error.headers?.get('X-Request-Id') ?? body.requestId ?? undefined,
  };
}

export const problemInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) =>
      throwError(() => (error instanceof HttpErrorResponse ? toProblem(error) : error)),
    ),
  );
