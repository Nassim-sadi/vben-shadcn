import { ref } from 'vue';

import { updatePreferences } from '@vben/preferences';

import { getPublicSettings } from '#/api';

/**
 * Login page background managed by the settings table. It is a module-level
 * ref so the auth layout can react when the value is refreshed after an edit.
 */
export const loginImage = ref('');
export const loginTitle = ref('');
export const loginDescription = ref('');

/**
 * Loads public branding values from the API and applies them to preferences.
 * Failures keep the bundled defaults so login still works when the table or
 * API is unavailable.
 */
export async function applyBrandingSettings() {
  try {
    const settings = await getPublicSettings();
    const title = settings['app.title']?.trim();
    const logo = settings['app.logo']?.trim();

    loginImage.value = settings['app.loginImage']?.trim() ?? '';
    loginTitle.value = settings['app.loginTitle']?.trim() ?? '';
    loginDescription.value = settings['app.loginDescription']?.trim() ?? '';

    if (title) {
      updatePreferences({ app: { name: title } });
    }
    if (logo) {
      updatePreferences({ logo: { source: logo } });
    }
    const favicon = settings['app.favicon']?.trim() ?? '/favicon.ico';
    if (favicon) {
      const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (link) {
        link.href = favicon;
      } else {
        const newLink = document.createElement('link');
        newLink.rel = 'icon';
        newLink.href = favicon;
        document.head.append(newLink);
      }
    }
    const copyright = (key: string, fallback: string) =>
      settings[`app.copyright.${key}`]?.trim() ?? fallback;
    updatePreferences({
      copyright: {
        companyName: copyright('companyName', import.meta.env.VITE_APP_TITLE ?? ''),
        companySiteLink: copyright('companySiteLink', ''),
        date: copyright('date', '2026'),
        enable: copyright('enable', 'true').toLowerCase() === 'true',
        icp: copyright('icp', ''),
        icpLink: copyright('icpLink', ''),
      },
    });
  } catch {
    // Keep the bundled title, logo, and gradient.
  }
}
