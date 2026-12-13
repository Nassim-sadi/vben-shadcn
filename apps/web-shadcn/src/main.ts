import {
  initPreferences,
  preferences,
  updatePreferences,
} from '@vben/preferences';
import { unmountGlobalLoading } from '@vben/utils';

import { overridesPreferences } from './preferences';

/**
 * After the application initialization is completed, the page is loaded and rendered.
 */
async function initApplication() {
  // name is used to specify the unique identifier of the project
  // Key prefixes used to distinguish preferences between different projects, stored data, and other data that need to be isolated
  const env = import.meta.env.PROD ? 'prod' : 'dev';
  const appVersion = import.meta.env.VITE_APP_VERSION;
  const namespace = `${import.meta.env.VITE_APP_NAMESPACE}-${appVersion}-${env}`;

  // App preferences initialization
  await initPreferences({
    namespace,
    overrides: overridesPreferences,
  });

  // accessMode is a structural selection (the menu is delivered by the backend /menu/all by role),
  // vben's preference cache priority is higher than overrides, the old cache will leave the frontend in
  // In localStorage -this forces alignment overrides and writes the corrections back to the cache.
  if (
    overridesPreferences.app?.accessMode &&
    preferences.app.accessMode !== overridesPreferences.app.accessMode
  ) {
    updatePreferences({
      app: { accessMode: overridesPreferences.app.accessMode },
    });
  }

  // Start the application and mount it
  // Vue application main logic and views
  const { bootstrap } = await import('./bootstrap');
  await bootstrap(namespace);

  // Remove and destroy loading
  unmountGlobalLoading();
}

void initApplication();
