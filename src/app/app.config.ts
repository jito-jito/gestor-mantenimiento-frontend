import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { registerLocaleData } from '@angular/common';
import localeEsCl from '@angular/common/locales/es-CL';
import { routes } from './app.routes';
import {
  bearerTokenInterceptor,
  demoRoleInterceptor,
  problemInterceptor,
  requestIdInterceptor,
} from './core/http/interceptors';

registerLocaleData(localeEsCl);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(
      withInterceptors([
        requestIdInterceptor,
        bearerTokenInterceptor,
        demoRoleInterceptor,
        problemInterceptor,
      ]),
    ),
    { provide: LOCALE_ID, useValue: 'es-CL' },
  ],
};
