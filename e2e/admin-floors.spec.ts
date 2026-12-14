import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-026 Admin Floor Management (E2E-A18)', () => {
  test('adds ordered floors (mezzanine/named level), blocks removal of occupied level L1, and saves unoccupied removal', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    // Switch to Malls tab and click Floors on Ambience Mall
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Malls' }).click();
    await page.locator('button[aria-label="Manage floors for Ambience Mall"]').click();

    await expect(page.locator('.floors-table')).toContainText('LG');
    await expect(page.locator('.floors-table')).toContainText('L1');

    // Add ordered Mezzanine M1 (order 0 -> sorted before L1=1) and empty floor L4
    await page.locator('app-floors input[formcontrolname="code"]').fill('M1');
    await page.locator('app-floors input[formcontrolname="name"]').fill('Mezzanine');
    await page.locator('app-floors input[formcontrolname="order"]').fill('0');
    await page.locator('app-floors button.add-floor-btn').click();
    await expect(page.locator('.floors-table')).toContainText('M1');

    // Save ordered structure
    await page.locator('app-floors button.save-floors-btn').click();
    await page.reload();
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Floors' }).click();
    await expect(page.locator('.floors-table')).toContainText('M1');

    // Attempt removing occupied floor L1 (Nike is on L1 in Ambience Mall) -> 409 error banner displayed
    await page.locator('button[aria-label="Remove floor L1"]').click();
    await page.locator('app-floors button.save-floors-btn').click();
    await expect(page.locator('.floor-error-banner')).toContainText('Cannot remove occupied floor(s): L1');

    // Revert back, remove unoccupied M1 -> saves cleanly
    await page.locator('app-floors button', { hasText: 'Revert' }).click();
    await page.locator('button[aria-label="Remove floor M1"]').click();
    await page.locator('app-floors button.save-floors-btn').click();
    await expect(page.locator('.floor-error-banner')).toHaveCount(0);
    await expect(page.locator('.floors-table')).not.toContainText('Mezzanine');
  });
});
