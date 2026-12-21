import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-065 Dining and Cuisine Discovery (E2E-P22)', () => {
  test('assigns cuisine tags to dining outlet in admin and filters /dining cleanly by cuisine', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    // Admin creates Pind Balluchi with Restaurant offering + North Indian & Continental cuisines
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
    await expect(page.locator('.store-table tbody tr').first()).toBeVisible();
    await page
      .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="city"]') })
      .click();
    await page.locator('mat-option', { hasText: 'Gurugram' }).click();
    await page
      .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="mallId"]') })
      .click();
    await page.locator('mat-option', { hasText: 'Ambience Mall' }).click();
    await page
      .locator('app-stores mat-form-field', {
        has: page.locator('mat-select[formcontrolname="floorCodes"]'),
      })
      .click();
    await page.getByRole('option', { name: 'L3 · Third Floor', exact: true }).click();
    await page.keyboard.press('Escape');

    await page.locator('app-stores input[formcontrolname="name"]').fill('Pind Balluchi');
    await page.locator('.offering-row').nth(0).locator('mat-form-field').click();
    await page.locator('mat-option', { hasText: 'Restaurant' }).click();
    await page
      .locator('app-stores mat-form-field', {
        has: page.locator('mat-select[formcontrolname="cuisineIds"]'),
      })
      .click();
    await page.getByRole('option', { name: 'North Indian', exact: true }).click();
    await page.getByRole('option', { name: 'Continental', exact: true }).click();
    await page.keyboard.press('Escape');
    await page.locator('app-stores textarea[formcontrolname="description"]').fill('Traditional North Indian dining');
    await page.locator('app-stores button.submit-btn').click();
    await expect(page.locator('app-stores input[formcontrolname="name"]')).toHaveValue('');

    await page.locator('app-store-admin-list input.admin-search-input').fill('Pind Balluchi');
    await expect(page.locator('.store-table tbody tr', { hasText: 'Pind Balluchi' })).toContainText(
      'North Indian',
    );

    // Public visitor opens /dining from top header nav -> sees both dining outlets, not Nike
    await page.goto('/');
    await page.locator('header nav a', { hasText: 'Dining' }).click();
    await expect(page).toHaveURL(/\/dining/);
    await expect(page.locator('.shop-grid')).toContainText('Garden Bistro');
    await expect(page.locator('.shop-grid')).toContainText('Pind Balluchi');
    await expect(page.locator('.shop-grid')).not.toContainText('Nike');

    // Filter by Italian cuisine -> keeps Garden Bistro, excludes Pind Balluchi
    await page.locator('.cuisine-tabs button', { hasText: 'Italian' }).click();
    await expect(page.locator('.shop-grid')).toContainText('Garden Bistro');
    await expect(page.locator('.shop-grid')).not.toContainText('Pind Balluchi');
  });
});
