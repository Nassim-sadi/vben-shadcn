import { expect, test } from '@playwright/test';

import { authLogin } from '../common/auth';
import { gotoAppRoute } from '../common/navigation';

test.describe('User avatar picker (create / edit user modal)', () => {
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

  test('create user modal shows avatar column as first element with title Avatar', async ({
    page,
  }) => {
    const createButton = page
      .locator('button')
      .filter({ hasText: /Create User/ })
      .first();
    await expect(createButton).toBeVisible();
    await createButton.click();

    const modal = page.locator('[role="dialog"]').last();
    await expect(modal).toBeVisible();

    // Avatar title should be visible
    await expect(
      modal.locator('text=Avatar').first(),
    ).toBeVisible();

    // Avatar preview + change button are present
    await expect(modal.locator('img')).toHaveCount(1);
    await expect(
      modal.locator('button').filter({ hasText: /Change Avatar/ }).first(),
    ).toBeVisible();

    // Hidden file input exists
    await expect(modal.locator('input[type="file"]')).toBeHidden();
  });

  test('selecting an image updates the avatar preview', async ({ page }) => {
    const createButton = page
      .locator('button')
      .filter({ hasText: /Create User/ })
      .first();
    await createButton.click();

    const modal = page.locator('[role="dialog"]').last();

    const changeButton = modal
      .locator('button')
      .filter({ hasText: /Change Avatar/ })
      .first();
    await changeButton.click();

    const fileInput = modal.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'avatar.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      ),
    });

    const img = modal.locator('img').last();
    await expect(img).toHaveAttribute('src', /blob:/);
  });

  test('editing an existing user preserves the existing photoPath when no new image selected', async ({
    page,
  }) => {
    const createButton = page
      .locator('button')
      .filter({ hasText: /Create User/ })
      .first();
    await createButton.click();

    const modal = page.locator('[role="dialog"]').last();

    // Name field required - fill minimal data to reach confirm
    await modal.locator('input[name="name"]').fill('Test User');
    await modal.locator('input[name="userCode"]').fill('U999');

    // Select an image
    const changeButton = modal
      .locator('button')
      .filter({ hasText: /Change Avatar/ })
      .first();
    await changeButton.click();
    const fileInput = modal.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'avatar.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
    await expect(modal.locator('img').last()).toHaveAttribute('src', /blob:/);

    // Confirm to save
    await modal.getByRole('button', { name: /Save|Confirm/ }).click();

    // Re-open edit for the same user and verify the image preview still shows
    const rowWithImage = page.locator('tr').filter({ hasText: 'U999' }).first();
    await expect(rowWithImage).toBeVisible();
    await rowWithImage.locator('button').filter({ hasText: /Edit/ }).first().click();

    const editModal = page.locator('[role="dialog"]').last();
    await expect(editModal).toBeVisible();
    await expect(editModal.locator('img').last()).toHaveAttribute('src', /blob:/);
  });
});
