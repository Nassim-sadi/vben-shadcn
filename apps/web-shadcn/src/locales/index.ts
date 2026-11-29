import type { App } from 'vue';

import type { LocaleSetupOptions, SupportedLanguagesType } from '@vben/locales';

import {
  $t,
  setupI18n as coreSetup,
  loadLocalesMapFromDir,
} from '@vben/locales';
import { preferences } from '@vben/preferences';

import dayjs from 'dayjs';

import {
  clearI18nCache,
  fetchI18nMessages,
  fetchI18nVersion,
  isI18nLanguage,
  readI18nCache,
  writeI18nCache,
  type I18nMessages,
} from '#/api/i18n';

const modules = import.meta.glob('./langs/**/*.json');

const localesMap = loadLocalesMapFromDir(
  /\.\/langs\/([^/]+)\/(.*)\.json$/,
  modules,
);

type MessageTree = Record<string, any>;

function cloneMessages(source: unknown): MessageTree {
  return JSON.parse(JSON.stringify(source ?? {})) as MessageTree;
}

/** DB keys are flat dotted paths; vue-i18n reads them as nested objects. */
function setMessagePath(target: MessageTree, key: string, value: string) {
  const parts = key.split('.').filter(Boolean);
  if (parts.length === 0) {
    return;
  }

  let current = target;
  for (let index = 0; index < parts.length - 1; index++) {
    const part = parts[index]!;
    if (
      typeof current[part] !== 'object' ||
      current[part] === null ||
      Array.isArray(current[part])
    ) {
      current[part] = {};
    }
    current = current[part] as MessageTree;
  }
  current[parts.at(-1)!] = value;
}

/**
 * Bundled JSON is the fallback; DB overrides are merged on top per key.
 * A failed version/bundle request never blocks app startup.
 */
async function loadMessages(lang: SupportedLanguagesType) {
  const [appLocaleMessages] = await Promise.all([
    localesMap[lang]?.(),
    loadDayjsLocale(lang),
  ]);
  const messages = cloneMessages(appLocaleMessages?.default);

  if (!isI18nLanguage(lang)) {
    return messages;
  }

  try {
    const version = await fetchI18nVersion();
    const cache = readI18nCache();
    let overrides: I18nMessages | undefined =
      cache?.version === version ? cache.bundles[lang] : undefined;

    if (!overrides) {
      overrides = await fetchI18nMessages(lang);
      // Old bundles belong to an older version, so keep only this language.
      writeI18nCache({ version, bundles: { [lang]: overrides } });
    }

    for (const [key, value] of Object.entries(overrides)) {
      setMessagePath(messages, key, value);
    }
  } catch (error) {
    console.warn('[i18n] Using bundled messages only:', error);
    clearI18nCache();
  }

  return messages;
}

/**
 * 加载dayjs的语言包
 * @param lang
 */
async function loadDayjsLocale(lang: SupportedLanguagesType) {
  let locale;
  switch (lang) {
    case 'en-US': {
      locale = await import('dayjs/locale/en');
      break;
    }
    case 'zh-CN': {
      locale = await import('dayjs/locale/zh-cn');
      break;
    }
    case 'zh-TW': {
      locale = await import('dayjs/locale/zh-tw');
      break;
    }
    // 默认使用英语
    default: {
      locale = await import('dayjs/locale/en');
    }
  }
  if (locale) {
    dayjs.locale(locale);
  } else {
    console.error(`Failed to load dayjs locale for ${lang}`);
  }
}

async function setupI18n(app: App, options: LocaleSetupOptions = {}) {
  await coreSetup(app, {
    defaultLocale: preferences.app.locale,
    loadMessages,
    missingWarn: !import.meta.env.PROD,
    ...options,
  });
}

export { $t, setupI18n };
