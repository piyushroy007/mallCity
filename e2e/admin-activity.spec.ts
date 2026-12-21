import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-032 Admin Activity Audit Trail (E2E-A22)', () => {
  test('records outlet mutations (move, archive, restore) and supports entity/action filtering in Activity tab', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    // Perform outlet edit/move, archive, and restore
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
    await page.locator('app-store-admin-list input.admin-search-input').fill('Adidas');
    const adidasRow = page
      .locator('.store-table tbody tr', { hasText: 'Adidas' })
      .filter({ hasText: 'Ambience Mall' })
      .first();
    await expect(adidasRow).toBeVisible();

    await adidasRow.locator('button[aria-label="Edit outlet Adidas"]').click();
    await page.locator('app-stores input[formcontrolname="shopNumber"]').fill('T-319');
    await page.locator('app-stores button.submit-btn').click();
    await expect(adidasRow).toContainText('T-319');

    await adidasRow.locator('button[aria-label="Archive outlet Adidas"]').click();
    await adidasRow.locator('button[aria-label="Confirm archive outlet Adidas"]').click();
    await expect(adidasRow).toContainText('ARCHIVED');

    await adidasRow.locator('button[aria-label="Restore outlet Adidas"]').click();
    await expect(adidasRow).toContainText('ACTIVE');

    // Open Activity tab and inspect newest-first audit events + filtering
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Activity' }).click();
    const activityTable = page.locator('.activity-table');
    await expect(activityTable).toContainText('Adidas');
    await expect(activityTable).toContainText('ARCHIVE');
    await expect(activityTable).toContainText('RESTORE');

    // Newest event should be RESTORE at first row
    await expect(activityTable.locator('tbody tr').first()).toContainText('RESTORE');

    // Filter by Entity = Shop & Action = ARCHIVE
    await page.locator('app-activity mat-select[aria-label="Filter by entity"]').click();
    await page.getByRole('option', { name: 'Shop', exact: true }).click();
    await page.locator('app-activity mat-select[aria-label="Filter by action"]').click();
    await page.getByRole('option', { name: 'ARCHIVE', exact: true }).click();
    await expect(activityTable).toContainText('ARCHIVE');
    await expect(activityTable).not.toContainText('RESTORE');

    // Restore original unit code after verifying Activity ordering cleanly
    await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
    await page.locator('app-store-admin-list input.admin-search-input').fill('Adidas');
    await adidasRow.locator('button[aria-label="Edit outlet Adidas"]').click();
    await page.locator('app-stores input[formcontrolname="shopNumber"]').fill('T-312');
    await page.locator('app-stores button.submit-btn').click();
    await expect(adidasRow).toContainText('T-312');
  });
});
