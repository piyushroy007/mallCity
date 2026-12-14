import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-030 Admin Archive and Restore (E2E-A14)', () => {
  test('archives outlet with confirmation, hides from public directory, and restores prior status', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();

    // 1. Cancel inline confirmation preserves outlet as ACTIVE
    await page.locator('app-store-admin-list input.admin-search-input').fill('Zara');
    const zaraRow = page.locator('.store-table tbody tr', { hasText: 'Zara' });
    await expect(zaraRow).toBeVisible();
    await page.locator('button[aria-label="Archive outlet Zara"]').click();
    await expect(page.locator('button[aria-label="Confirm archive outlet Zara"]')).toBeVisible();
    await page.locator('button[aria-label="Cancel archive outlet Zara"]').click();
    await expect(zaraRow).toContainText('ACTIVE');

    // 2. Confirm Archive -> disappears from public directory
    await page.locator('button[aria-label="Archive outlet Zara"]').click();
    await page.locator('button[aria-label="Confirm archive outlet Zara"]').click();
    await expect(zaraRow).toContainText('ARCHIVED');

    await page.goto('/malls?city=Gurugram');
    await page.locator('app-card', { hasText: 'MGF Metropolitan' }).locator('button.view-details-btn').click();
    await expect(page).toHaveURL(/\/shops/);
    await expect(page.locator('body')).toContainText('MGF Metropolitan');
    await expect(page.locator('body')).not.toContainText('Zara');

    // 3. Filter Archived pill -> Restore Zara -> returns to public directory as ACTIVE
    await page.goto('/admin');
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
    await page.locator('.status-pill', { hasText: 'Archived' }).click();
    await page.locator('app-store-admin-list input.admin-search-input').fill('Zara');
    await expect(page.locator('.store-table tbody tr', { hasText: 'Zara' })).toContainText('ARCHIVED');
    await page.locator('button[aria-label="Restore outlet Zara"]').click();
    await page.locator('.status-pill', { hasText: 'All' }).click();
    await expect(page.locator('.store-table tbody tr', { hasText: 'Zara' })).toContainText('ACTIVE');

    await page.goto('/malls?city=Gurugram');
    await page.locator('app-card', { hasText: 'MGF Metropolitan' }).locator('button.view-details-btn').click();
    await expect(page).toHaveURL(/\/shops/);
    await expect(page.locator('body')).toContainText('Zara');

    // 4. Draft outlet archive + restore returns to DRAFT (not ACTIVE)
    await page.goto('/admin');
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
    await expect(page.locator('.store-table tbody tr').first()).toBeVisible();
    await page.locator('app-stores mat-select[formcontrolname="city"]').scrollIntoViewIfNeeded();
    await page
      .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="city"]') })
      .click();
    await page.locator('mat-option', { hasText: 'Gurugram' }).click();
    await page
      .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="mallId"]') })
      .click();
    await page.locator('mat-option', { hasText: 'MGF Metropolitan' }).click();
    await page
      .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="status"]') })
      .click();
    await page.getByRole('option', { name: 'DRAFT', exact: true }).click();
    await page
      .locator('app-stores mat-form-field', {
        has: page.locator('mat-select[formcontrolname="floorCodes"]'),
      })
      .click();
    await page.getByRole('option', { name: 'G · Ground Floor', exact: true }).click();
    await page.keyboard.press('Escape');
    await page.locator('app-stores input[formcontrolname="name"]').fill('Kiosk Draft Test');
    await page.locator('app-stores textarea[formcontrolname="description"]').fill('Draft kiosk for archive restore check');
    await page.locator('.offering-row').nth(0).locator('mat-form-field').click();
    await page.locator('mat-option', { hasText: 'Clothing' }).click();
    await page.locator('app-stores button.submit-btn').click();

    await page.locator('app-store-admin-list input.admin-search-input').fill('Kiosk Draft Test');
    const draftRow = page.locator('.store-table tbody tr', { hasText: 'Kiosk Draft Test' });
    await expect(draftRow).toContainText('DRAFT');
    await page.locator('button[aria-label="Archive outlet Kiosk Draft Test"]').click();
    await page.locator('button[aria-label="Confirm archive outlet Kiosk Draft Test"]').click();
    await expect(draftRow).toContainText('ARCHIVED');
    await page.locator('button[aria-label="Restore outlet Kiosk Draft Test"]').click();
    await expect(draftRow).toContainText('DRAFT');
  });
});
