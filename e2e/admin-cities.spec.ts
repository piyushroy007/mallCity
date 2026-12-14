import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-024 Admin City Management (E2E-A03, E2E-A04, E2E-A05)', () => {
  test('creates, edits, deactivates, and reactivates a city with public visibility sync', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    // E2E-A03: Add Pune
    const uniqueCode = 400 + (Date.now() % 500);
    await page.locator('input[formcontrolname="state"]').fill('Maharashtra');
    await page.locator('input[formcontrolname="name"]').fill('Pune');
    await page.locator('input[formcontrolname="displayName"]').fill('Pune (Poona)');
    await page.locator('input[formcontrolname="aliasesText"]').fill('Poona, Pune');
    await page.locator('input[formcontrolname="cityCode"]').fill(String(uniqueCode));
    await page.locator('button.submit-btn').click();

    await expect(page.locator('.city-table')).toContainText('Pune (Poona)');

    // Reload /admin and verify Pune persists once in admin table
    await page.reload();
    await expect(page.locator('.city-table')).toContainText('Pune (Poona)');

    // E2E-A04: Edit Pune state/displayName
    await page.locator('button[aria-label="Edit Pune"]').click();
    await page.locator('input[formcontrolname="displayName"]').fill('Pune Metro');
    await page.locator('button.submit-btn').click();
    await expect(page.locator('.city-table')).toContainText('Pune Metro');

    // E2E-A05: Deactivate Pune -> leaves public discovery dropdown, stays visible in admin as Inactive
    await page.locator('button[aria-label="Deactivate Pune"]').click();
    await expect(page.locator('.city-table')).toContainText('Inactive');

    await page.goto('/');
    const homeSelectText = await page.locator('select[aria-label="Choose city"]').textContent();
    expect(homeSelectText || '').not.toContain('Pune Metro');

    // Return to /admin and re-activate Pune -> returns to public discovery
    await page.goto('/admin');
    await page.locator('button[aria-label="Activate Pune"]').click();
    await page.goto('/');
    await expect(page.locator('select[aria-label="Choose city"]')).toContainText('Pune Metro');
  });
});
