import type { App } from 'vue';

import type { LocaleSetupOptions, SupportedLanguagesType } from '@vben/locales';

import type {
  I18nLanguageOption,
  I18nRuntimeMeta,
  I18nVersionResponse,
} from '#/api/i18n';

import { setSupportLanguages } from '@vben/constants';
import {
  $t,
  setupI18n as coreSetup,
  $te as coreTe,
  loadLocalesMapFromDir,
} from '@vben/locales';
import { preferences, updatePreferences } from '@vben/preferences';

import dayjs from 'dayjs';

import {
  BUILTIN_I18N_LANGUAGES,
  fetchI18nBundle,
  fetchI18nLanguages,
  fetchI18nVersion,
  readI18nCache,
  writeI18nCache,
} from '#/api/i18n';

const modules = import.meta.glob('./langs/**/*.json');

const localesMap = loadLocalesMapFromDir(
  /\.\/langs\/([^/]+)\/(.*)\.json$/,
  modules,
);

type MessageTree = Record<string, any>;

let activeLanguages: I18nLanguageOption[] = [...BUILTIN_I18N_LANGUAGES];
let activeDefaultLang = 'en-US';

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

function normalizeLanguageOptions(
  languages: I18nLanguageOption[] | undefined,
): I18nLanguageOption[] {
  return (languages ?? [])
    .filter((language) => Boolean(language?.code))
    .map((language) => ({
      code: language.code,
      label: language.label || language.nativeName || language.code,
      nativeName: language.nativeName || language.label || language.code,
    }));
}

function toRuntimeMeta(
  lang: string,
  bundle: {
    dayjsLocale?: null | string;
    direction?: null | string;
    fallbackLang?: null | string;
  },
): I18nRuntimeMeta {
  return {
    code: lang,
    dayjsLocale: bundle.dayjsLocale ?? null,
    direction: bundle.direction === 'rtl' ? 'rtl' : 'ltr',
    fallbackLang: bundle.fallbackLang ?? null,
  };
}

/**
 * Fetch the enabled language registry before the app renders. If the API is
 * unavailable, use the last known cache and finally the built-in list.
 */
async function loadRuntimeLanguages(): Promise<string> {
  const cached = readI18nCache();
  let languages = normalizeLanguageOptions(cached?.languages);
  let defaultLang = cached?.defaultLang || 'en-US';

  try {
    const [remoteLanguages, version] = await Promise.all([
      fetchI18nLanguages(),
      fetchI18nVersion(),
    ]);

    const nextLanguages = normalizeLanguageOptions(remoteLanguages);
    if (nextLanguages.length > 0) {
      languages = nextLanguages;
    }
    defaultLang = version.defaultLang || defaultLang;

    // A changed version invalidates cached DB overrides and runtime metadata.
    const versionChanged = !cached || cached.version !== version.version;
    writeI18nCache({
      bundles: versionChanged ? {} : (cached?.bundles ?? {}),
      defaultLang,
      languages,
      runtime: versionChanged ? {} : (cached?.runtime ?? {}),
      version: version.version,
    });
  } catch (error) {
    console.warn('[i18n] Unable to load language registry:', error);
  }

  if (languages.length === 0) {
    languages = [...BUILTIN_I18N_LANGUAGES];
  }
  if (!languages.some((language) => language.code === defaultLang)) {
    defaultLang = languages[0]?.code || 'en-US';
  }

  activeLanguages = languages;
  activeDefaultLang = defaultLang;

  setSupportLanguages(
    languages.map((language) => ({
      label: language.label,
      value: language.code,
    })),
  );

  const requested = String(preferences.app.locale || '');
  const codes = new Set(languages.map((language) => language.code));
  const resolved = codes.has(requested)
    ? requested
    : codes.has(defaultLang)
      ? defaultLang
      : codes.has('en-US')
        ? 'en-US'
        : languages[0]?.code || 'en-US';

  if (resolved !== requested) {
    updatePreferences({
      app: { locale: resolved as SupportedLanguagesType },
    });
  }

  return resolved;
}

/**
 * Bundled JSON is the fallback; DB overrides are merged on top per key.
 * A failed version/bundle request never blocks app startup.
 */
async function loadMessages(lang: SupportedLanguagesType) {
  const langCode = normalizeLocaleCode(String(lang));
  let cache = readI18nCache();
  let versionInfo: I18nVersionResponse | null = null;

  try {
    versionInfo = await fetchI18nVersion();
    if (!cache || cache.version !== versionInfo.version) {
      cache = {
        bundles: {},
        defaultLang: versionInfo.defaultLang || cache?.defaultLang,
        languages: cache?.languages,
        runtime: {},
        version: versionInfo.version,
      };
      writeI18nCache(cache);
    }
  } catch (error) {
    console.warn('[i18n] Unable to load translation version:', error);
  }

  let overrides = cache?.bundles?.[langCode];
  let runtime = cache?.runtime?.[langCode];

  if (!overrides) {
    try {
      const bundle = await fetchI18nBundle(langCode);
      overrides = bundle.messages ?? {};
      runtime = toRuntimeMeta(langCode, bundle);

      const latest = readI18nCache() ?? cache;
      if (latest) {
        latest.version =
          versionInfo?.version || latest.version || bundle.version;
        latest.defaultLang =
          versionInfo?.defaultLang || latest.defaultLang || activeDefaultLang;
        latest.bundles = { ...latest.bundles, [langCode]: overrides };
        latest.runtime = { ...latest.runtime, [langCode]: runtime };
        cache = latest;
        writeI18nCache(cache);
      }
    } catch (error) {
      console.warn('[i18n] Using bundled messages only:', error);
    }
  }

  const fallbackLang =
    runtime?.fallbackLang || cache?.defaultLang || activeDefaultLang || 'en-US';
  const bundledLang = findBundledLanguage(langCode, fallbackLang);
  const appLocaleMessages = await localesMap[bundledLang]?.();
  const messages = cloneMessages(appLocaleMessages?.default);

  const direction = runtime?.direction === 'rtl' ? 'rtl' : 'ltr';
  document?.documentElement?.setAttribute('dir', direction);
  document?.documentElement?.setAttribute('lang', langCode);

  await loadDayjsLocale(langCode, runtime?.dayjsLocale);

  for (const [key, value] of Object.entries(overrides ?? {})) {
    // An empty DB value means "no override"; keep the bundled JSON fallback
    // instead of blanking the message (which also makes $te() return false).
    if (typeof value !== 'string' || !value.trim()) {
      continue;
    }
    setMessagePath(messages, key, value);
  }

  return messages;
}

function normalizeLocaleCode(lang: string) {
  const lower = lang?.toLowerCase?.();
  if (lower === 'fr') return 'fr-FR';
  return lang;
}

function findBundledLanguage(lang: string, fallbackLang: string) {
  const normalizedLang = normalizeLocaleCode(lang);
  const normalizedFallback = normalizeLocaleCode(fallbackLang);
  const candidates = [
    normalizedLang,
    lang,
    normalizedFallback,
    fallbackLang,
    activeDefaultLang,
    'en-US',
    ...activeLanguages.map((language) => language.code),
  ];

  for (const candidate of candidates) {
    const normalized = normalizeLocaleCode(candidate);
    if (normalized && localesMap[normalized]) {
      return normalized;
    }
    if (candidate && localesMap[candidate]) {
      return candidate;
    }
  }
  return 'en-US';
}

/**
 * Load a dayjs locale pack. Unknown/custom locales fall back to English,
 * matching the UI's bundled locale behavior.
 */
async function loadDayjsLocale(lang: string, dayjsLocale?: null | string) {
  const requested = (dayjsLocale || lang || 'en').toLowerCase();
  let locale;

  switch (requested) {
    case 'zh-cn':
    case 'zh_cn':
    case 'zh-hans': {
      locale = await import('dayjs/locale/zh-cn');
      break;
    }
    case 'zh-tw':
    case 'zh_tw':
    case 'zh-hant': {
      locale = await import('dayjs/locale/zh-tw');
      break;
    }
    case 'en':
    case 'en-us':
    case 'en_us': {
      locale = await import('dayjs/locale/en');
      break;
    }
    case 'fr':
    case 'fr-fr':
    case 'fr_fr': {
      locale = await import('dayjs/locale/fr');
      break;
    }
    default: {
      locale = await import('dayjs/locale/en');
    }
  }

  if (locale) {
    dayjs.locale(locale);
  }
}

async function setupI18n(app: App, options: LocaleSetupOptions = {}) {
  const defaultLocale = await loadRuntimeLanguages();
  await coreSetup(app, {
    defaultLocale: defaultLocale as SupportedLanguagesType,
    loadMessages,
    missingWarn: !import.meta.env.PROD,
    ...options,
  });
}

const $te: typeof coreTe = coreTe;

export { $t, $te, setupI18n };
