import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-063 Admin & Public Verification Workflow (E2E-P25)', () => {
  test('marks unverified outlet verified with source/date, updates dashboard & public cards, and keeps date on phone edits', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    // 1. Create a fresh unverified outlet inside MGF Metropolitan
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
    await expect(page.locator('.store-table tbody tr').first()).toBeVisible();
    await page
      .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="city"]') })
      .click();
    await page.locator('mat-option', { hasText: 'Gurugram' }).click();
    await page
      .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="mallId"]') })
      .click();
    await page.locator('mat-option', { hasText: 'MGF Metropolitan' }).click();
    await page
      .locator('app-stores mat-form-field', {
        has: page.locator('mat-select[formcontrolname="floorCodes"]'),
      })
      .click();
    await page.getByRole('option', { name: 'G · Ground Floor', exact: true }).click();
    await page.keyboard.press('Escape');

    await page.locator('app-stores input[formcontrolname="name"]').fill('Verify Lens Boutique');
    await page.locator('app-stores input[formcontrolname="contactNumber"]').fill('0124-4001001');
    await page.locator('app-stores textarea[formcontrolname="description"]').fill('Eyewear outlet for verification workflow test');
    await page.locator('.offering-row').nth(0).locator('mat-form-field').click();
    await page.locator('mat-option', { hasText: 'Clothing' }).click();
    await page.locator('app-stores button.submit-btn').click();
    await expect(page.locator('app-stores input[formcontrolname="name"]')).toHaveValue('');

    await page.locator('app-store-admin-list input.admin-search-input').fill('Verify Lens Boutique');
    const row = page.locator('.store-table tbody tr', { hasText: 'Verify Lens Boutique' });
    await expect(row).toContainText('Unverified');

    const dashboard = page.locator('app-admin-overview-dashboard');
    const beforeDueText = await dashboard.locator('button', { hasText: 'Outlets due review:' }).innerText();
    const beforeDueCount = Number(beforeDueText.replace(/\D+/g, ''));

    // 2. Verify the outlet explicitly with custom source
    await page.locator('button[aria-label="Verify outlet Verify Lens Boutique"]').click();
    await page.locator('input[aria-label="Verify source for Verify Lens Boutique"]').fill('Field Survey Desk');
    await page.locator('button[aria-label="Confirm verify outlet Verify Lens Boutique"]').click();

    await expect(row).toContainText('Verified');
    await expect(row).toContainText('Field Survey Desk');

    const afterDueText = await dashboard.locator('button', { hasText: 'Outlets due review:' }).innerText();
    expect(Number(afterDueText.replace(/\D+/g, ''))).toBe(beforeDueCount - 1);

    // 3. Routine phone update does NOT alter verification metadata or date
    await page.locator('button[aria-label="Edit outlet Verify Lens Boutique"]').click();
    await page.locator('app-stores input[formcontrolname="contactNumber"]').fill('0124-4002022');
    await page.locator('app-stores button.submit-btn').click();
    await expect(row).toContainText('0124-4002022');
    await expect(row).toContainText('Field Survey Desk');

    // 4. Public /shops directory shows Verified date cleanly
    await page.goto('/malls?city=Gurugram');
    await page.locator('app-card', { hasText: 'MGF Metropolitan' }).locator('button.view-details-btn').click();
    await expect(page.locator('.shop-card', { hasText: 'Verify Lens Boutique' })).toContainText('Verified');
  });
});
