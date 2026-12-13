import type { APIRequestContext } from '@playwright/test';

import type { LoginData } from './base-data-client';

import { expect, test } from '@playwright/test';

import { BaseDataClient } from './base-data-client';

const FIRST_PASSWORD = 'TempPass123!';
const SECOND_PASSWORD = 'AnotherPass123!';

async function loginAs(
  request: APIRequestContext,
  username: string,
  password: string,
) {
  const client = new BaseDataClient(request);
  const data = await client.login(username, password);
  return { client, data };
}

test.describe('Password policy API via frontend calls', () => {
  test.describe.configure({ mode: 'serial' });

  let admin: BaseDataClient | undefined;
  let userCode = '';

  test.afterEach(async () => {
    if (!admin || !userCode) {
      return;
    }
    try {
      await admin.ok('DELETE', `/system/user/${encodeURIComponent(userCode)}`);
    } catch {
      // Ignore cleanup failures; the test failure already has the context.
    }
    userCode = '';
  });

  test('forced change, restricted token, role gate and admin reset', async ({
    request,
  }) => {
    admin = new BaseDataClient(request);
    await admin.login();

    userCode = `PW-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    await admin.ok('POST', '/system/user', {
      deptId: '0',
      gender: 1,
      id: userCode,
      name: `Password Test ${userCode}`,
      roleCode: 'viewer',
      status: 1,
      userCode,
    });

    // New accounts start with NULL passwordChangedDate, so login is allowed
    // but returns a token that can only call the change endpoint.
    const first = await loginAs(request, userCode, '123');
    expect(
      first.data.requiresPasswordChange,
      'new account requires change',
    ).toBe(true);

    const blockedList = await first.client.raw(
      'GET',
      '/system/user/list?page=1&pageSize=1',
    );
    expect(blockedList.status, 'restricted token cannot read users').toBe(403);

    const changed = await first.client.ok<LoginData>(
      'POST',
      '/auth/change-password',
      {
        confirmPassword: FIRST_PASSWORD,
        currentPassword: '123',
        newPassword: FIRST_PASSWORD,
      },
    );
    expect(changed.accessToken, 'change returns a normal token').toBeTruthy();
    first.client.setToken(changed.accessToken);

    // A normal non-admin token still lacks the reset-password permission.
    const blockedReset = await first.client.raw(
      'POST',
      `/system/user/${encodeURIComponent(userCode)}/reset-password`,
    );
    expect(blockedReset.status, 'non-admin cannot reset passwords').toBe(403);

    const afterChange = await loginAs(request, userCode, FIRST_PASSWORD);
    expect(
      afterChange.data.requiresPasswordChange,
      'normal login after change',
    ).toBe(false);

    // Admin reset sets the literal default password and forces another change.
    await admin.ok(
      'POST',
      `/system/user/${encodeURIComponent(userCode)}/reset-password`,
    );
    const oldPassword = new BaseDataClient(request);
    const rejected = await oldPassword.raw('POST', '/auth/login', {
      username: userCode,
      password: FIRST_PASSWORD,
    });
    expect(
      rejected.body?.code,
      'old password is rejected after reset',
    ).not.toBe(0);

    const afterResetDefault = await loginAs(request, userCode, '123');
    expect(
      afterResetDefault.data.requiresPasswordChange,
      'reset forces change',
    ).toBe(true);

    const changedAgain = await afterResetDefault.client.ok<LoginData>(
      'POST',
      '/auth/change-password',
      {
        confirmPassword: SECOND_PASSWORD,
        currentPassword: '123',
        newPassword: SECOND_PASSWORD,
      },
    );
    afterResetDefault.client.setToken(changedAgain.accessToken);

    const finalLogin = await loginAs(request, userCode, SECOND_PASSWORD);
    expect(
      finalLogin.data.requiresPasswordChange,
      'final login is normal',
    ).toBe(false);
  });
});
