// Local development: `npm start` proxies /api/assets to the Asset Service (see proxy.conf.json).
export const environment = {
  production: false,
  apiBaseUrl: '/api',
  useFakeAuth: true,
};
