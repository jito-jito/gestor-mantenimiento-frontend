import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { RUNTIME_CONFIG, loadRuntimeConfig } from './app/core/config/runtime-config';
import { ENTRA_SESSION, startEntraSession } from './app/core/auth/entra-session';

// The sign-in mode and the Entra session are resolved before Angular starts, so the route
// guards already know who is signed in when the app comes back from the Microsoft login page.
async function main(): Promise<void> {
  const config = await loadRuntimeConfig();
  const entra = config.authMode === 'entra' ? await startEntraSession(config.entra) : null;
  await bootstrapApplication(App, {
    ...appConfig,
    providers: [
      ...appConfig.providers,
      { provide: RUNTIME_CONFIG, useValue: config },
      { provide: ENTRA_SESSION, useValue: entra },
    ],
  });
}

main().catch((err) => console.error(err));
