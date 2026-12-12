import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

export type AuthMode = 'demo' | 'entra';

export interface EntraConfig {
  clientId: string;
  tenantId: string;
  /** Scope of the API, e.g. api://<client id>/access_as_user. */
  apiScope: string;
}

/**
 * Settings that change per deployment without rebuilding the image. In the container, Nginx
 * serves /config.json from its environment variables (AUTH_MODE, ENTRA_*). With `ng serve`
 * there is no /config.json and the values of `environment` apply.
 */
export interface RuntimeConfig {
  authMode: AuthMode;
  entra: EntraConfig;
}

export const RUNTIME_CONFIG = new InjectionToken<RuntimeConfig>('RUNTIME_CONFIG');

export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  const fallback: RuntimeConfig = { authMode: environment.authMode, entra: environment.entra };
  try {
    const response = await fetch('/config.json', { cache: 'no-store' });
    const type = response.headers.get('Content-Type') ?? '';
    if (!response.ok || !type.includes('json')) {
      return fallback;
    }
    const loaded = (await response.json()) as Partial<RuntimeConfig>;
    return {
      authMode: loaded.authMode === 'entra' ? 'entra' : 'demo',
      entra: { ...fallback.entra, ...loaded.entra },
    };
  } catch {
    return fallback;
  }
}
