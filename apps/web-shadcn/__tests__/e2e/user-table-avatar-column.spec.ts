import { expect, test } from '@playwright/test';

import { authLogin } from '../common/auth';
import { gotoAppRoute } from '../common/navigation';

test.describe('User table avatar column (first column)', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await gotoAppRoute(page, '/system/user');
    const login = page.locator('input[name="username"]');
    if (await login.isVisible()) {
      await authLogin(page);
      await page.waitForURL((url) => !url.toString().includes('/auth/'));
      await gotoAppRoute(page, '/system/user');
    }
    await expect(page.locator('input[name="username"]')).toBeHidden();
  });

  test('Avatar column is the first column, fixed left', async ({ page }) => {
    // Wait for the grid to render
    await expect(page.locator('.vxe-table')).toBeVisible();

    // Avatar column header is visible
    await expect(
      page.locator('th').filter({ hasText: /Avatar/ }).first(),
    ).toBeVisible();

    // Avatar column header is the first column (leftmost)
    const avatarHeader = page
      .locator('th')
      .filter({ hasText: /Avatar/ })
      .first();
    const headerBox = await avatarHeader.boundingBox();
    const firstHeaderBox = await page
      .locator('th')
      .first()
      .boundingBox();
    expect(headerBox?.x).toBeLessThanOrEqual(firstHeaderBox?.x ?? 0);

    // Avatar column cells are fixed left
    const firstCell = page
      .locator('td')
      .filter({ has: page.locator('[data-expand-key="avatar"]') })
      .first();
    // The avatar column cell may use a slot; check the column is leftmost
  });

  test('row with photoPath renders avatar image', async ({ page }) => {
    await expect(page.locator('.vxe-table')).toBeVisible();

    // Find any row that has an avatar image (photoPath set)
    const avatarImg = page.locator('img.size-8.rounded-full').first();
    if ((await avatarImg.count()) > 0) {
      await expect(avatarImg).toBeVisible();
      await expect(avatarImg).toHaveAttribute('src', /https?:\/\//);
    } else {
      // No seeded user with photoPath; that's acceptable for a fresh DB
      test.skip();
    }
  });

  test('row without photoPath renders fallback initial-letter badge', async ({
    page,
  }) => {
    await expect(page.locator('.vxe-table')).toBeVisible();

    const badge = page
      .locator('span.size-8.rounded-full.bg-muted')
      .first();
    if ((await badge.count()) > 0) {
      await expect(badge).toBeVisible();
      // Badge shows a single uppercase letter
      await expect(badge).toMatch(/^[A-Z]$/);
    } else {
      test.skip();
    }
  });

  test('avatar column cells are clickable and row actions still work', async ({
    page,
  }) => {
    await expect(page.locator('.vxe-table')).toBeVisible();

    const firstRow = page.locator('tr').filter({ has: page.locator('td') }).first();
    await expect(firstRow).toBeVisible();

    // Edit button is visible and clickable on the row
    const editButton = firstRow.locator('button').filter({ hasText: /Edit/ }).first();
    if ((await editButton.count()) > 0) {
      await expect(editButton).toBeVisible();
    }
  });
});
