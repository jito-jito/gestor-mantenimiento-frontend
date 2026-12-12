import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { InteractionRequiredAuthError } from '@azure/msal-browser';
import { EMPTY, catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { ENTRA_SESSION } from '../auth/entra-session';
import { Problem } from '../../shared/models/api';

/** Adds X-Request-Id to every call so errors can be traced across services. */
export const requestIdInterceptor: HttpInterceptorFn = (req, next) =>
  next(
    req.headers.has('X-Request-Id')
      ? req
      : req.clone({ setHeaders: { 'X-Request-Id': crypto.randomUUID() } }),
  );

/**
 * With Entra ID: adds the access token for our API (Authorization: Bearer) to calls to /api.
 * MSAL renews it silently; if the session needs the user again, it redirects to sign in.
 */
export const bearerTokenInterceptor: HttpInterceptorFn = (req, next) => {
  const entra = inject(ENTRA_SESSION, { optional: true });
  if (!entra?.account || !req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }
  const request = { scopes: [entra.apiScope], account: entra.account };
  return from(entra.client.acquireTokenSilent(request)).pipe(
    catchError((error: unknown) => {
      if (error instanceof InteractionRequiredAuthError) {
        void entra.client.acquireTokenRedirect(request);
        return EMPTY;
      }
      return throwError(() => error);
    }),
    switchMap((result) =>
      next(req.clone({ setHeaders: { Authorization: `Bearer ${result.accessToken}` } })),
    ),
  );
};

/**
 * Demo mode only: sends the role chosen in the demo login, for services running AUTH_MODE=demo.
 */
export const demoRoleInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const user = auth.user();
  if (auth.mode !== 'demo' || !user) {
    return next(req);
  }
  return next(
    req.clone({
      setHeaders: {
        'X-Demo-Role': user.role,
        'X-Demo-User': user.id,
        // Header values must be ASCII: the name travels URI-encoded.
        'X-Demo-Name': encodeURIComponent(user.displayName),
        'X-Demo-Email': user.email ?? '',
      },
    }),
  );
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
