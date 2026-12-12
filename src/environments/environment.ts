// Production build. The container decides the sign-in mode at runtime through /config.json
// (Nginx, from AUTH_MODE and ENTRA_*); these values only apply if that file is missing.
// The ids are public (they travel in every sign-in request); they are not secrets.
export const environment = {
  production: true,
  apiBaseUrl: '/api',
  authMode: 'demo' as 'demo' | 'entra',
  entra: {
    clientId: '5874f4fd-63de-4cc6-9c3f-22e645852815',
    tenantId: '752c90c6-213c-4c0e-9f42-527bc610cef5',
    apiScope: 'api://5874f4fd-63de-4cc6-9c3f-22e645852815/access_as_user',
  },
};
