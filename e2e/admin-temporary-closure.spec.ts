import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-031 Admin Temporary Closure and Reopen (E2E-A21)', () => {
  test('marks outlet temporarily closed with reason and reopen date, shows closure publicly, and reopens cleanly', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
    await page.locator('app-store-admin-list input.admin-search-input').fill('Adidas');
    const adidasRow = page
      .locator('.store-table tbody tr', { hasText: 'Adidas' })
      .filter({ hasText: 'Ambience Mall' })
      .first();
    await expect(adidasRow).toBeVisible();

    await adidasRow.locator('button[aria-label="Edit outlet Adidas"]').click();
    await page
      .locator('app-stores mat-form-field', {
        has: page.locator('mat-select[formcontrolname="status"]'),
      })
      .click();
    await page.getByRole('option', { name: 'TEMPORARILY_CLOSED', exact: true }).click();

    await page.locator('app-stores input[formcontrolname="closureReason"]').fill('Renovation upgrade');
    await page.locator('app-stores input[formcontrolname="reopenAt"]').fill('2026-12-30');
    await page.locator('app-stores button.submit-btn').click();

    await expect(adidasRow).toContainText('TEMPORARILY_CLOSED');
    await expect(adidasRow).toContainText('Renovation upgrade');

    // Public directory shows closure notice instead of hiding or claiming Open
    await page.goto('/malls?city=Gurugram');
    await page.locator('app-card', { hasText: 'Ambience Mall' }).locator('button.view-details-btn').click();
    await expect(page).toHaveURL(/\/shops/);
    const adidasCard = page.locator('.shop-card', { hasText: 'Adidas' });
    await expect(adidasCard).toContainText('Temporarily closed');
    await expect(adidasCard).toContainText('Renovation upgrade');

    // Return to Admin, filter Temp Closed, and click one-click Reopen without wiping hours
    await page.goto('/admin');
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
    await page.locator('.status-pill', { hasText: 'Temp Closed' }).click();
    await page.locator('app-store-admin-list input.admin-search-input').fill('Adidas');
    await expect(adidasRow).toContainText('TEMPORARILY_CLOSED');

    await adidasRow.locator('button[aria-label="Reopen outlet Adidas"]').click();
    await page.locator('.status-pill', { hasText: 'All' }).click();
    await expect(adidasRow).toContainText('ACTIVE');
    await expect(adidasRow).not.toContainText('Renovation upgrade');

    // Verify public notice cleared after reopen
    await page.goto('/malls?city=Gurugram');
    await page.locator('app-card', { hasText: 'Ambience Mall' }).locator('button.view-details-btn').click();
    await expect(page.locator('.shop-card', { hasText: 'Adidas' })).not.toContainText('Temporarily closed');
  });
});
