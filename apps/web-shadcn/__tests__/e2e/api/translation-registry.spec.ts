import { expect, test } from '@playwright/test';

import { BaseDataClient } from './base-data-client';

type PublicLanguage = {
  code: string;
  label: string;
  nativeName: string;
};

type AdminLanguage = {
  dayjsLocale?: null | string;
  direction: string;
  fallbackLang?: null | string;
  fflag: 'N' | 'Y';
  isDefault: boolean;
  langCode: string;
  langName: string;
  nativeName: string;
};

type MatrixCell = {
  fflag?: 'N' | 'Y';
  id?: number;
  value?: null | string;
  version?: null | string;
};

type MatrixLanguage = {
  code: string;
  label: string;
  nativeName: string;
};

type MatrixItem = {
  cells: Record<string, MatrixCell | null>;
  displayOrder: number;
  module?: null | string;
  translationKey: string;
};

type MatrixResponse = {
  items: MatrixItem[];
  languages: MatrixLanguage[];
  total: number;
};

type MatrixSaveResult = {
  conflicts: string[];
  errors: Record<string, string>;
};

type Version = {
  defaultLang: string;
  version: string;
};

type Bundle = {
  direction?: string;
  fallbackLang?: null | string;
  lang: string;
  messages: Record<string, string>;
  version: string;
};

const KEY = 'system.translation.sourceDb';

test.describe('Translation registry API via frontend calls', () => {
  test.describe.configure({ mode: 'serial' });

  let client: BaseDataClient;
  let originalValue: null | string = null;
  let targetLang = '';

  test.beforeEach(async ({ request }) => {
    client = new BaseDataClient(request);
    await client.login();
  });

  test.afterEach(async () => {
    if (!targetLang) {
      return;
    }

    try {
      await client.ok('PUT', '/system/translation/matrix', {
        translationKey: KEY,
        values: { [targetLang]: originalValue },
        versions: {},
      });
    } catch {
      // Ignore cleanup failures; the test failure already has the context.
    } finally {
      originalValue = null;
      targetLang = '';
    }
  });

  test('public runtime endpoints expose enabled language metadata', async () => {
    const languages = await client.ok<PublicLanguage[]>(
      'GET',
      '/i18n/languages',
    );

    expect(
      languages.length,
      'at least one language is enabled',
    ).toBeGreaterThan(0);
    expect(
      languages.every(
        (language) =>
          Boolean(language.code) &&
          Boolean(language.label) &&
          Boolean(language.nativeName),
      ),
      'public language rows include code, label and nativeName',
    ).toBe(true);
    expect(Object.keys(languages[0] ?? {}).sort()).toEqual([
      'code',
      'label',
      'nativeName',
    ]);

    const version = await client.ok<Version>('GET', '/i18n/version');
    expect(version.defaultLang, 'default language is exposed').toBeTruthy();
    expect(
      languages.some((language) => language.code === version.defaultLang),
      'default language is enabled',
    ).toBe(true);

    const bundle = await client.ok<Bundle>(
      'GET',
      `/i18n/messages?lang=${encodeURIComponent(version.defaultLang)}`,
    );
    expect(bundle.lang).toBe(version.defaultLang);
    expect(bundle.version).toBe(version.version);
    expect(bundle.direction === 'ltr' || bundle.direction === 'rtl').toBe(true);
    expect(Object.keys(bundle.messages).length).toBeGreaterThan(0);
  });

  test('language management keeps exactly one enabled default', async () => {
    const languages = await client.ok<AdminLanguage[]>(
      'GET',
      '/system/language/list',
    );

    expect(languages.length, 'language registry has rows').toBeGreaterThan(0);

    const defaults = languages.filter(
      (language) => language.isDefault && language.fflag === 'Y',
    );
    expect(defaults, 'exactly one enabled default').toHaveLength(1);

    const defaultLanguage = defaults[0];
    const refused = await client.raw(
      'PUT',
      `/system/language/${encodeURIComponent(defaultLanguage.langCode)}`,
      { ...defaultLanguage, fflag: 'N' },
    );
    expect(refused.body?.code, 'default language cannot be disabled').not.toBe(
      0,
    );

    const after = await client.ok<AdminLanguage[]>(
      'GET',
      '/system/language/list',
    );
    const unchanged = after.find(
      (language) => language.langCode === defaultLanguage.langCode,
    );
    expect(unchanged?.fflag, 'default language stays enabled').toBe('Y');
    expect(unchanged?.isDefault, 'default flag is preserved').toBe(true);
  });

  test('matrix reset, override, validation and conflict handling', async () => {
    const initial = await client.ok<MatrixResponse>(
      'GET',
      `/system/translation/matrix?keyword=${encodeURIComponent(KEY)}&page=1&pageSize=50`,
    );
    const initialItem = initial.items.find(
      (item) => item.translationKey === KEY,
    );
    expect(initialItem, 'seeded key is present in the matrix').toBeTruthy();

    const language =
      initial.languages.find((entry) => entry.code === 'en-US') ??
      initial.languages[0];
    expect(language, 'at least one enabled language is returned').toBeTruthy();
    if (!initialItem || !language) {
      return;
    }

    targetLang = language.code;
    originalValue = initialItem.cells?.[targetLang]?.value ?? null;

    const invalid = await client.raw('PUT', '/system/translation/matrix', {
      translationKey: KEY,
      values: { [targetLang]: 'Invalid @ message' },
      versions: {},
    });
    expect(invalid.body?.code, 'invalid message is rejected').not.toBe(0);
    expect(
      (invalid.body?.data as MatrixSaveResult | null)?.errors?.[targetLang],
      'validation error is per language',
    ).toBeTruthy();

    // Reset first: the inactive pivot row must remain addressable so a later
    // override reuses it rather than inserting a duplicate.
    await client.ok('PUT', '/system/translation/matrix', {
      translationKey: KEY,
      values: { [targetLang]: null },
      versions: {},
    });

    const resetMatrix = await client.ok<MatrixResponse>(
      'GET',
      `/system/translation/matrix?keyword=${encodeURIComponent(KEY)}&page=1&pageSize=50`,
    );
    const resetCell = resetMatrix.items.find(
      (item) => item.translationKey === KEY,
    )?.cells?.[targetLang];
    expect(resetCell, 'reset row is still returned').toBeTruthy();
    expect(resetCell?.value ?? null, 'reset value is hidden').toBeNull();
    expect(
      resetCell?.version,
      'reset row has a concurrency version',
    ).toBeTruthy();
    if (!resetCell?.version) {
      return;
    }

    const edited = `Matrix ${Math.random().toString(36).slice(2, 8)}`;
    await client.ok<MatrixSaveResult>('PUT', '/system/translation/matrix', {
      translationKey: KEY,
      values: { [targetLang]: edited },
      versions: { [targetLang]: resetCell.version },
    });

    const bundle = await client.ok<Bundle>(
      'GET',
      `/i18n/messages?lang=${encodeURIComponent(targetLang)}`,
    );
    expect(bundle.messages[KEY], 'override is served in the bundle').toBe(
      edited,
    );

    const conflict = await client.raw('PUT', '/system/translation/matrix', {
      translationKey: KEY,
      values: { [targetLang]: 'Stale write' },
      versions: { [targetLang]: resetCell.version },
    });
    expect(conflict.body?.code, 'stale version is rejected').not.toBe(0);
    expect(
      (conflict.body?.data as MatrixSaveResult | null)?.conflicts,
      'conflict is reported for the language',
    ).toContain(targetLang);

    const afterConflict = await client.ok<Bundle>(
      'GET',
      `/i18n/messages?lang=${encodeURIComponent(targetLang)}`,
    );
    expect(afterConflict.messages[KEY], 'stale write did not persist').toBe(
      edited,
    );
  });
});
