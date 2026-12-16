import { expect, test } from '@playwright/test';

import { authLogin } from '../common/auth';
import { gotoAppRoute } from '../common/navigation';

test.describe('Base form two-column / single-column layout', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await gotoAppRoute(page, '/base/model');
    const login = page.locator('input[name="username"]');
    if (await login.isVisible()) {
      await authLogin(page);
      await page.waitForURL((url) => !url.toString().includes('/auth/'));
      await gotoAppRoute(page, '/base/model');
    }
    await expect(page.locator('input[name="username"]')).toBeHidden();
  });

  async function openCreateModal(page, routePath: string, moduleKey: string) {
    await gotoAppRoute(page, routePath);
    // Wait for the grid to render
    await expect(page.locator('.vxe-table')).toBeVisible();

    const createButton = page
      .locator('button')
      .filter({ hasText: /Create/ })
      .first();
    await expect(createButton).toBeVisible();
    await createButton.click();

    const modal = page.locator('[role="dialog"]').last();
    await expect(modal).toBeVisible();
    return modal;
  }

  test('model create modal (~57 fields) uses two-column layout on desktop', async ({
    page,
  }) => {
    const modal = await openCreateModal(page, '/base/model', 'model');

    const form = modal.locator('.grid-cols-2').first();
    await expect(form).toBeVisible();

    // Two fields side by side in the same row
    await expect(form.locator('[data-expand-key="model"]')).toBeVisible();
    await expect(form.locator('[data-expand-key="modelDesc"]')).toBeVisible();

    // Label width is fixed (~110px) and left-aligned
    const firstLabel = form
      .locator('[data-slot="form-label"]')
      .first();
    await expect(firstLabel).toHaveAttribute('style', /width: 110px/);
    await expect(firstLabel).toHaveClass(/justify-start/);
  });

  test('warehouse create modal (6 fields) uses single-column layout', async ({
    page,
  }) => {
    const modal = await openCreateModal(page, '/base/warehouse', 'warehouse');

    const form = modal.locator('.grid-cols-1').first();
    await expect(form).toBeVisible();

    // Not two-column
    await expect(form.locator('.grid-cols-2')).toHaveCount(0);

    // Fields stack vertically
    await expect(form.locator('[data-expand-key="wareHouseName"]')).toBeVisible();
  });

  test('site create modal (19 fields) uses two-column layout', async ({
    page,
  }) => {
    const modal = await openCreateModal(page, '/base/site', 'site');

    const form = modal.locator('.grid-cols-2').first();
    await expect(form).toBeVisible();

    await expect(form.locator('[data-expand-key="siteName"]')).toBeVisible();
  });

  test('model create modal switches to single column on mobile breakpoint', async ({
    page,
  }) => {
    const modal = await openCreateModal(page, '/base/model', 'model');

    // Resize to mobile width (< md breakpoint = 768px)
    await page.setViewportSize({ height: 900, width: 640 });

    // Form should no longer be grid-cols-2
    const form = modal.locator('.grid-cols-2').first();
    await expect(form).toBeHidden();
  });
});
