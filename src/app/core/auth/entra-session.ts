import { InjectionToken } from '@angular/core';
import {
  AccountInfo,
  BrowserCacheLocation,
  IPublicClientApplication,
  createStandardPublicClientApplication,
} from '@azure/msal-browser';
import { EntraConfig } from '../config/runtime-config';

/** MSAL client plus the account that finished signing in (null when nobody is signed in). */
export interface EntraSession {
  client: IPublicClientApplication;
  account: AccountInfo | null;
  apiScope: string;
}

export const ENTRA_SESSION = new InjectionToken<EntraSession | null>('ENTRA_SESSION');

/**
 * Starts MSAL before Angular boots, so guards already know the session: completes a pending
 * redirect from the Entra login page (Authorization Code + PKCE) and picks the account.
 * Tokens stay in sessionStorage, managed by MSAL; the app never stores them itself.
 */
export async function startEntraSession(config: EntraConfig): Promise<EntraSession> {
  const client = await createStandardPublicClientApplication({
    auth: {
      clientId: config.clientId,
      authority: `https://login.microsoftonline.com/${config.tenantId}`,
      redirectUri: `${window.location.origin}/`,
      postLogoutRedirectUri: `${window.location.origin}/login`,
    },
    cache: { cacheLocation: BrowserCacheLocation.SessionStorage },
  });
  const result = await client.handleRedirectPromise();
  const account = result?.account ?? client.getAllAccounts()[0] ?? null;
  client.setActiveAccount(account);
  return { client, account, apiScope: config.apiScope };
}
