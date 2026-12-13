import type { PagedResult } from './base-data-client';

import { expect, test } from '@playwright/test';

import { BaseDataClient } from './base-data-client';

type TranslationRow = {
  displayOrder: number;
  fflag: 'N' | 'Y';
  id: number;
  langCode: string;
  module?: string;
  remark?: string;
  translationKey: string;
  translationValue?: string;
};

type Bundle = {
  lang: string;
  messages: Record<string, string>;
  version: string;
};

type Version = { version: string };

const KEY = 'system.translation.sourceDb';

function toInput(row: TranslationRow) {
  return {
    displayOrder: row.displayOrder,
    fflag: row.fflag,
    langCode: row.langCode,
    module: row.module,
    remark: row.remark,
    translationKey: row.translationKey,
    translationValue: row.translationValue,
  };
}

test.describe('Translation API via frontend calls', () => {
  test.describe.configure({ mode: 'serial' });

  let client: BaseDataClient;
  let original: TranslationRow | undefined;

  test.beforeEach(async ({ request }) => {
    client = new BaseDataClient(request);
    await client.login();
  });

  test.afterEach(async () => {
    if (!original) {
      return;
    }
    try {
      await client.ok(
        'PUT',
        `/system/translation/${original.id}`,
        toInput(original),
      );
    } catch {
      // Ignore cleanup failures; the test failure already has the context.
    }
    original = undefined;
  });

  test('edit and reset change the public bundle', async () => {
    const list = await client.ok<PagedResult<TranslationRow>>(
      'GET',
      `/system/translation/list?langCode=en-US&keyword=${encodeURIComponent(KEY)}`,
    );
    const row = list.items.find((item) => item.translationKey === KEY);
    expect(row, 'seeded row exists').toBeTruthy();
    original = row;
    if (!row) {
      return;
    }

    const version0 = await client.ok<Version>('GET', '/i18n/version');
    const invalid = await client.raw<Bundle>(
      'GET',
      '/i18n/messages?lang=xx-XX',
    );
    expect(invalid.body?.code, 'invalid language is rejected').not.toBe(0);

    const edited = `Edited ${Math.random().toString(36).slice(2, 8)}`;
    await client.ok('PUT', `/system/translation/${row.id}`, {
      ...toInput(row),
      translationValue: edited,
    });

    const version1 = await client.ok<Version>('GET', '/i18n/version');
    expect(version1.version, 'version changes after edit').not.toBe(
      version0.version,
    );

    const bundle1 = await client.ok<Bundle>('GET', '/i18n/messages?lang=en-US');
    expect(bundle1.messages[KEY], 'bundle contains the edited value').toBe(
      edited,
    );

    await client.ok('PUT', `/system/translation/${row.id}`, {
      ...toInput(row),
      fflag: 'N',
    });

    const version2 = await client.ok<Version>('GET', '/i18n/version');
    expect(version2.version, 'version changes after reset').not.toBe(
      version1.version,
    );

    const bundle2 = await client.ok<Bundle>('GET', '/i18n/messages?lang=en-US');
    expect(
      bundle2.messages[KEY],
      'reset hides the DB override',
    ).toBeUndefined();
  });
});
