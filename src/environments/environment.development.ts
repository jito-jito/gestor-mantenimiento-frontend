// Development build (`npm start`): /api/v1/* goes to the local services (see proxy.conf.json).
// The services run with AUTH_MODE=demo locally, so the frontend uses the demo login too.
// Change authMode to 'entra' to try Microsoft sign-in against services running with AUTH_MODE=entra.
export const environment = {
  production: false,
  apiBaseUrl: '/api',
  authMode: 'demo' as 'demo' | 'entra',
  entra: {
    clientId: '5874f4fd-63de-4cc6-9c3f-22e645852815',
    tenantId: '752c90c6-213c-4c0e-9f42-527bc610cef5',
    apiScope: 'api://5874f4fd-63de-4cc6-9c3f-22e645852815/access_as_user',
  },
};
