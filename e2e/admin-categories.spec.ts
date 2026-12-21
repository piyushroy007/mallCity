import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-027 Admin Category Management (E2E-A17)', () => {
  test('adds child category + synonym, rejects hierarchy cycles, requires reassignment on retire, and restores cleanly', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Categories' }).click();
    await expect(page.locator('.categories-table')).toContainText('Footwear');

    // Add child category under Footwear with synonym
    await page.locator('app-categories mat-select[formcontrolname="parentId"]').click();
    await page.locator('mat-option', { hasText: 'Footwear' }).click();
    await page.locator('app-categories input[formcontrolname="name"]').fill('Trail running shoes');
    await page.locator('app-categories input[formcontrolname="aliasesText"]').fill('Trail sneakers, Terrain');
    await page.locator('app-categories button.submit-cat-btn').click();

    await expect(page.locator('.categories-table')).toContainText('Trail running shoes');
    await expect(page.locator('.categories-table')).toContainText('Trail sneakers');

    // Reject cycle: attempt setting Footwear's parent to its child "Trail running shoes"
    await page.locator('button[aria-label="Edit category Footwear"]').click();
    await page.locator('app-categories mat-select[formcontrolname="parentId"]').click();
    await page.locator('mat-option', { hasText: 'Trail running shoes' }).click();
    await page.locator('app-categories button.submit-cat-btn').click();
    await expect(page.locator('.cat-error-banner')).toContainText(/cycle/i);
    await page.locator('app-categories button', { hasText: 'Cancel Edit' }).click();

    // Block retiring referenced Sports shoes without reassign target, then retire with reassignment and restore
    await page.locator('button[aria-label="Retire category Sports shoes"]').click();
    await page.locator('button.confirm-retire-btn').click();
    await expect(page.locator('.cat-error-banner')).toContainText(/reassign/i);

    await page.locator('app-categories .reassign-select mat-select').click();
    await page.locator('mat-option', { hasText: 'Trail running shoes' }).click();
    await page.locator('button.confirm-retire-btn').click();

    await expect(page.locator('.categories-table tr', { hasText: 'Sports shoes' })).toContainText('Retired');

    await page.locator('button[aria-label="Restore category Sports shoes"]').click();
    await expect(page.locator('.categories-table tr', { hasText: 'Sports shoes' })).toContainText('Active');

    // Retire temporary category back to Sports shoes so existing outlets keep canonical references
    await page.locator('button[aria-label="Retire category Trail running shoes"]').click();
    await page.locator('app-categories .reassign-select mat-select').click();
    await page.locator('mat-option', { hasText: 'Sports shoes' }).click();
    await page.locator('button.confirm-retire-btn').click();
    await expect(page.locator('.categories-table tr', { hasText: 'Trail running shoes' })).toContainText('Retired');
  });
});
