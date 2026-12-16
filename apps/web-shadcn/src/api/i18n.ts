export const I18N_CACHE_KEY = `${import.meta.env.VITE_APP_NAMESPACE}:i18n:v1`;

/** Built-in locale packs. The DB registry can add more at runtime. */
export const I18N_LANGUAGES = ['en-US', 'zh-CN', 'zh-TW', 'fr-FR'] as const;

export const BUILTIN_I18N_LANGUAGES: I18nLanguageOption[] = [
  { code: 'en-US', label: 'English', nativeName: 'English' },
  { code: 'zh-CN', label: 'Chinese Simplified', nativeName: '简体中文' },
  { code: 'zh-TW', label: 'Chinese Traditional', nativeName: '繁體中文' },
  { code: 'fr-FR', label: 'French', nativeName: 'Français' },
];

export type I18nLanguage = string;

export type I18nMessages = Record<string, string>;

export interface I18nLanguageOption {
  code: string;
  label: string;
  nativeName: string;
}

export interface I18nRuntimeMeta {
  code: string;
  dayjsLocale?: null | string;
  direction: 'ltr' | 'rtl';
  fallbackLang?: null | string;
}

export interface I18nBundleResponse {
  dayjsLocale?: null | string;
  direction?: 'ltr' | 'rtl' | string;
  fallbackLang?: null | string;
  lang: string;
  messages: I18nMessages;
  version: string;
}

export interface I18nVersionResponse {
  defaultLang: string;
  version: string;
}

export interface I18nCache {
  bundles: Record<string, I18nMessages>;
  defaultLang?: string;
  languages?: I18nLanguageOption[];
  runtime?: Record<string, I18nRuntimeMeta>;
  version: string;
}

interface ApiEnvelope<T> {
  code: number;
  data: T;
  message?: null | string;
}

export function isBuiltinI18nLanguage(lang: string): boolean {
  return (I18N_LANGUAGES as readonly string[]).includes(lang);
}

export function isI18nLanguage(lang: string): lang is I18nLanguage {
  return Boolean(lang?.trim());
}

async function fetchApi<T>(path: string): Promise<T> {
  const response = await fetch(`/api${path}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`i18n request failed: ${response.status}`);
  }

  const payload = (await response.json()) as ApiEnvelope<T>;
  if (payload?.code !== 0) {
    throw new Error(payload?.message || 'i18n request failed');
  }
  return payload.data;
}

/** Anonymous, public bundle. Plain fetch: i18n loads before Pinia/requestClient. */
export async function fetchI18nBundle(
  lang: string,
): Promise<I18nBundleResponse> {
  return await fetchApi<I18nBundleResponse>(
    `/i18n/messages?lang=${encodeURIComponent(lang)}`,
  );
}

export async function fetchI18nMessages(lang: string): Promise<I18nMessages> {
  const bundle = await fetchI18nBundle(lang);
  return bundle.messages ?? {};
}

export async function fetchI18nVersion(): Promise<I18nVersionResponse> {
  const result = await fetchApi<I18nVersionResponse>('/i18n/version');
  return {
    defaultLang: result.defaultLang || 'en-US',
    version: result.version ?? '',
  };
}

export async function fetchI18nLanguages(): Promise<I18nLanguageOption[]> {
  const result = await fetchApi<I18nLanguageOption[]>('/i18n/languages');
  return Array.isArray(result) ? result : [];
}

export function readI18nCache(): I18nCache | null {
  try {
    const raw = localStorage.getItem(I18N_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<I18nCache>;
    if (!parsed?.version || !parsed.bundles) {
      return null;
    }
    return {
      bundles: parsed.bundles,
      defaultLang: parsed.defaultLang,
      languages: parsed.languages,
      runtime: parsed.runtime,
      version: parsed.version,
    };
  } catch {
    return null;
  }
}

export function writeI18nCache(cache: I18nCache): void {
  try {
    localStorage.setItem(I18N_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Cache is best-effort; bundled JSON is always available as fallback.
  }
}

/** Call after an admin edit so the next app load refetches the DB bundle. */
export function clearI18nCache(): void {
  try {
    localStorage.removeItem(I18N_CACHE_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}
