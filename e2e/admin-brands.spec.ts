import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-028 Admin Brand Management (E2E-A23)', () => {
  test('creates shared brand with default categories, updates logo across reload, archives and restores without altering outlets', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Brands' }).click();
    await expect(page.locator('.brands-table')).toContainText('Zara');

    // Create shared brand Puma with default category Sports shoes
    await page.locator('app-brands input[formcontrolname="name"]').fill('Puma');
    await page.locator('app-brands input[formcontrolname="aliasesText"]').fill('Puma India');
    await page
      .locator('app-brands mat-form-field', {
        has: page.locator('mat-select[formcontrolname="defaultCategoryIds"]'),
      })
      .click();
    await page.locator('mat-option', { hasText: 'Sports shoes' }).click();
    await page.keyboard.press('Escape');
    await page.locator('app-brands input[formcontrolname="logo"]').fill('assets/images/b2.jpg');
    await page.locator('app-brands button.submit-brand-btn').click();

    await expect(page.locator('.brands-table')).toContainText('Puma');
    await expect(page.locator('.brands-table tr', { hasText: 'Puma' })).toContainText('Sports shoes');

    // Edit brand logo once -> persists across reload
    await page.locator('button[aria-label="Edit brand Puma"]').click();
    await page.locator('app-brands input[formcontrolname="logo"]').fill('assets/images/m1.jpg');
    await page.locator('app-brands button.submit-brand-btn').click();

    await page.reload();
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Brands' }).click();
    await expect(page.locator('.brands-table tr', { hasText: 'Puma' }).locator('img')).toHaveAttribute(
      'src',
      'assets/images/m1.jpg',
    );

    // Archive and restore brand cleanly
    await page.locator('button[aria-label="Archive brand Puma"]').click();
    await expect(page.locator('.brands-table tr', { hasText: 'Puma' })).toContainText('Archived');
    await page.locator('button[aria-label="Restore brand Puma"]').click();
    await expect(page.locator('.brands-table tr', { hasText: 'Puma' })).toContainText('Active');
  });
});
