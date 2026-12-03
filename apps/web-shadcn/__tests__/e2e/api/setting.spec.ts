import { expect, test } from '@playwright/test';

import { BaseDataClient } from './base-data-client';

type Setting = {
  description?: null | string;
  fflag: 'N' | 'Y';
  settingKey: string;
  settingValue: string;
};

const KEY = 'app.title';

test.describe('System settings API via frontend calls', () => {
  test.describe.configure({ mode: 'serial' });

  let client: BaseDataClient;
  let originalValue: null | string = null;

  test.beforeEach(async ({ request }) => {
    client = new BaseDataClient(request);
    await client.login();
  });

  test.afterEach(async () => {
    if (originalValue === null) {
      return;
    }

    try {
      await client.ok('PUT', `/system/setting/${encodeURIComponent(KEY)}`, {
        settingValue: originalValue,
      });
    } catch {
      // Ignore cleanup failures; the test failure already has the context.
    } finally {
      originalValue = null;
    }
  });

  test('public branding endpoint exposes the editable values', async () => {
    const settings = await client.ok<Record<string, string>>(
      'GET',
      '/system/setting/public',
    );

    expect(Object.keys(settings)).toEqual(
      expect.arrayContaining(['app.loginImage', 'app.logo', 'app.title']),
    );
    expect(settings['app.title']).toBeTruthy();
  });

  test('admin can list and update a setting', async () => {
    const settings = await client.ok<Setting[]>('GET', '/system/setting/list');
    const current = settings.find((setting) => setting.settingKey === KEY);

    expect(current, `${KEY} exists in the settings table`).toBeTruthy();
    originalValue = current!.settingValue;

    const nextValue = `${originalValue} test`;
    const updated = await client.ok<Setting>(
      'PUT',
      `/system/setting/${encodeURIComponent(KEY)}`,
      { settingValue: nextValue },
    );

    expect(updated.settingValue).toBe(nextValue);

    const publicSettings = await client.ok<Record<string, string>>(
      'GET',
      '/system/setting/public',
    );
    expect(publicSettings[KEY]).toBe(nextValue);
  });
});
