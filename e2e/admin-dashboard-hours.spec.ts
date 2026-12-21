import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-062 Admin Dashboard, Hours/Exceptions Editor, and Draft Publish (E2E-A19, A24, A25)', () => {
  test('edits mall weekly hours + dated exception, toggles outlet override & inherits back, and publishes draft from dashboard jump', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    // E2E-A24: Dashboard overview loads metrics cleanly
    const dashboard = page.locator('app-admin-overview-dashboard');
    await expect(dashboard).toContainText('Catalog & Operations Overview');
    await expect(dashboard).toContainText('Outlets');
    await expect(dashboard).toContainText('Malls & Venues');
    await expect(dashboard).toContainText('Verification Due');

    // E2E-A25: Create a Draft outlet, verify Dashboard count updates & links into Draft list, then publish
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
      .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="status"]') })
      .click();
    await page.getByRole('option', { name: 'DRAFT', exact: true }).click();
    await page
      .locator('app-stores mat-form-field', {
        has: page.locator('mat-select[formcontrolname="floorCodes"]'),
      })
      .click();
    await page.getByRole('option', { name: 'L1 · First Floor', exact: true }).click();
    await page.keyboard.press('Escape');
    await page.locator('app-stores input[formcontrolname="name"]').fill('Omega Draft Outlet');
    await page.locator('app-stores textarea[formcontrolname="description"]').fill('Ready draft store');
    await page.locator('.offering-row').nth(0).locator('mat-form-field').click();
    await page.locator('mat-option', { hasText: 'Clothing' }).click();
    await page.locator('app-stores button.submit-btn').click();

    await expect(dashboard).toContainText(/Drafts:\s*[1-9]/);

    // Jump from Dashboard Drafts pill back into Stores tab filtered to DRAFT
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Cities' }).click();
    await dashboard.locator('button', { hasText: /Drafts:/ }).first().click();
    await page.locator('app-store-admin-list input.admin-search-input').fill('Omega Draft Outlet');
    const draftRow = page.locator('.store-table tbody tr', { hasText: 'Omega Draft Outlet' });
    await expect(draftRow).toContainText('DRAFT');

    await page.locator('button[aria-label="Publish outlet Omega Draft Outlet"]').click();
    await page.locator('app-store-admin-list .status-pill', { hasText: 'All' }).click();
    await expect(draftRow).toContainText('ACTIVE');

    // E2E-A19: Set weekly schedule + holiday exception on MGF Metropolitan across reload
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Malls' }).click();
    await page.locator('button[aria-label="Edit MGF Metropolitan"]').click();
    await page.locator('app-malls button.apply-std-hours-btn').click();
    await page.locator('app-malls button.add-exception-btn').click();
    await page.locator('app-malls input[aria-label="Exception reason"]').first().fill('Diwali Holiday');
    await page.locator('app-malls button.submit-btn').click();

    await page.reload();
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Malls' }).click();
    await page.locator('button[aria-label="Edit MGF Metropolitan"]').click();
    await expect(page.locator('app-malls input[aria-label="SUN open"]')).toHaveValue('10:00');
    await expect(page.locator('app-malls input[aria-label="Exception reason"]').first()).toHaveValue('Diwali Holiday');

    // E2E-A19: Toggle outlet Nike to Custom Override -> save -> reload -> revert back to Inherit Mall Hours
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
    await page.locator('app-store-admin-list input.admin-search-input').fill('Nike');
    const nikeRow = page
      .locator('.store-table tbody tr', { hasText: 'Nike' })
      .filter({ hasText: 'Ambience Mall' })
      .first();
    await nikeRow.locator('button[aria-label="Edit outlet Nike"]').click();
    await page.locator('app-stores button.mode-btn', { hasText: 'Custom Override' }).click();
    await page.locator('app-stores button.apply-std-hours-btn').click();
    await page.locator('app-stores input[aria-label="SUN open"]').fill('11:00');
    await page.locator('app-stores button.submit-btn').click();

    await page.reload();
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
    await page.locator('app-store-admin-list input.admin-search-input').fill('Nike');
    await nikeRow.locator('button[aria-label="Edit outlet Nike"]').click();
    await expect(page.locator('app-stores input[aria-label="SUN open"]')).toHaveValue('11:00');

    await page.locator('app-stores button.mode-btn', { hasText: 'Inherit Mall Hours' }).click();
    await page.locator('app-stores button.submit-btn').click();

    await nikeRow.locator('button[aria-label="Edit outlet Nike"]').click();
    await expect(page.locator('app-stores')).toContainText('inherits weekly schedule');
  });
});
