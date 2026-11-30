import type { I18nLanguage } from '#/api/i18n';

type FlatMessages = Record<string, string>;

const modules = import.meta.glob('./langs/**/*.json', { eager: true });

const defaults: Partial<Record<I18nLanguage, FlatMessages>> = {};

function flatten(value: unknown, prefix: string, target: FlatMessages) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    if (prefix) {
      target[prefix] = String(value ?? '');
    }
    return;
  }

  for (const [key, child] of Object.entries(value)) {
    flatten(child, prefix ? `${prefix}.${key}` : key, target);
  }
}

for (const [path, module] of Object.entries(modules)) {
  const match = /^\.\/langs\/([^/]+)\/(.*)\.json$/.exec(path);
  if (!match) {
    continue;
  }

  const lang = match[1] as I18nLanguage;
  const namespace = match[2]!;
  const source = (module as { default?: unknown }).default ?? module;
  const bundle = (defaults[lang] ??= {});
  flatten(source, namespace, bundle);
}

/** Bundled JSON value for a key, before any DB override. */
export function getBundledMessage(
  lang: string,
  key: string,
): string | undefined {
  if (lang !== 'en-US' && lang !== 'zh-CN' && lang !== 'zh-TW') {
    return undefined;
  }
  return defaults[lang as I18nLanguage]?.[key];
}
