export const I18N_CACHE_KEY = 'mes-manager:i18n:v1';

export const I18N_LANGUAGES = ['en-US', 'zh-CN', 'zh-TW'] as const;

export type I18nLanguage = (typeof I18N_LANGUAGES)[number];

export type I18nMessages = Record<string, string>;

export interface I18nCache {
  bundles: Partial<Record<I18nLanguage, I18nMessages>>;
  version: string;
}

interface I18nBundleResponse {
  lang: string;
  messages: I18nMessages;
  version: string;
}

interface I18nVersionResponse {
  version: string;
}

interface ApiEnvelope<T> {
  code: number;
  data: T;
  message?: string | null;
}

export function isI18nLanguage(lang: string): lang is I18nLanguage {
  return (I18N_LANGUAGES as readonly string[]).includes(lang);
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
export async function fetchI18nMessages(lang: I18nLanguage): Promise<I18nMessages> {
  const bundle = await fetchApi<I18nBundleResponse>(
    `/i18n/messages?lang=${encodeURIComponent(lang)}`,
  );
  return bundle.messages ?? {};
}

export async function fetchI18nVersion(): Promise<string> {
  const result = await fetchApi<I18nVersionResponse>('/i18n/version');
  return result.version ?? '';
}

export function readI18nCache(): I18nCache | null {
  try {
    const raw = localStorage.getItem(I18N_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as I18nCache;
    if (!parsed?.version || !parsed.bundles) {
      return null;
    }
    return parsed;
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
