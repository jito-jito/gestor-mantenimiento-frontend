// Production build: the frontend reaches every service through one public base URL
// (Azure API Management in the cloud). Replaced at deploy time if the URL changes.
export const environment = {
  production: true,
  apiBaseUrl: '/api',
  /** Until the Entra ID tenant and App Roles exist, the role is chosen in the UI. */
  useFakeAuth: true,
};
