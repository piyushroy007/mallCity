import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test.describe('MC-029 Admin Outlet Management (E2E-A11 to A13, A15, A26)', () => {
  test('creates multi-floor multi-offering outlet with upload, moves mall/floor/unit across reload', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    const tmpImg = path.join(os.tmpdir(), `mc029-outlet-${Date.now()}.png`);
    fs.writeFileSync(tmpImg, Buffer.from(TINY_PNG_BASE64, 'base64'));

    try {
      await page.goto('/login');
      await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
      await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
      await page.locator('button[type="submit"]').click();
      await expect(page).toHaveURL(/\/admin/);

      await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
      await expect(page.locator('app-store-admin-list')).toContainText('Existing Outlets');

      // E2E-A11 + A26: Create Timberland Express spanning G + L1 with Footwear (MEN, WOMEN) & Clothing (KIDS)
      await page.locator('input#shopImgUpload').setInputFiles(tmpImg);
      await page
        .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="city"]') })
        .click();
      await page.locator('mat-option', { hasText: 'Gurugram' }).click();

      await page
        .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="mallId"]') })
        .click();
      await page.locator('mat-option', { hasText: 'Ambience Mall' }).click();

      await page
        .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="floorCodes"]') })
        .click();
      await page.getByRole('option', { name: 'G · Ground Floor', exact: true }).click();
      await page.getByRole('option', { name: 'L1 · First Floor', exact: true }).click();
      await page.keyboard.press('Escape');

      await page.locator('app-stores input[formcontrolname="name"]').fill('Timberland Express');
      await page.locator('app-stores input[formcontrolname="shopNumber"]').fill('G-18');
      await page.locator('app-stores input[formcontrolname="zone"]').fill('East');
      await page.locator('app-stores input[formcontrolname="contactNumber"]').fill('0124-4550011');
      await page.locator('app-stores textarea[formcontrolname="description"]').fill('Outdoor footwear and apparel flagship');

      // Offering 1: Footwear + MEN + WOMEN
      await page.locator('.offering-row').nth(0).locator('mat-form-field').first().click();
      await page.locator('mat-option', { hasText: 'Footwear' }).click();
      await page.locator('.offering-row').nth(0).getByRole('checkbox', { name: 'MEN', exact: true }).click();
      await page.locator('.offering-row').nth(0).getByRole('checkbox', { name: 'WOMEN', exact: true }).click();

      // Offering 2: Clothing + KIDS
      await page.locator('button.add-offering-btn').click();
      await page.locator('.offering-row').nth(1).locator('mat-form-field').first().click();
      await page.locator('mat-option', { hasText: 'Clothing' }).click();
      await page.locator('.offering-row').nth(1).getByRole('checkbox', { name: 'KIDS', exact: true }).click();

      await page.locator('app-stores button.submit-btn').click();
      await expect(page.locator('app-stores input[formcontrolname="name"]')).toHaveValue('');

      await page.locator('app-store-admin-list input.admin-search-input').fill('Timberland Express');
      const createdRow = page.locator('.store-table tbody tr', { hasText: 'Timberland Express' });
      await expect(createdRow).toBeVisible();
      await expect(createdRow).toContainText('Ambience Mall');
      await expect(createdRow).toContainText('G, L1');
      await expect(createdRow).toContainText('Footwear (MEN, WOMEN)');
      await expect(createdRow).toContainText('Clothing (KIDS)');

      // E2E-A12 + A13 + A15: Reload -> reopen edit -> move mall, floor, unit & phone -> verify persistence
      await page.reload();
      await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
      await page.locator('app-store-admin-list input.admin-search-input').fill('Timberland Express');
      await expect(page.locator('.store-table tbody tr', { hasText: 'Timberland Express' })).toBeVisible();

      await page.locator('button[aria-label="Edit outlet Timberland Express"]').click();
      await expect(page.locator('app-stores input[formcontrolname="shopNumber"]')).toHaveValue('G-18');

      await page
        .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="mallId"]') })
        .click();
      await page.locator('mat-option', { hasText: 'MGF Metropolitan' }).click();

      await page
        .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="floorCodes"]') })
        .click();
      await page.getByRole('option', { name: 'G · Ground Floor', exact: true }).click();
      await page.getByRole('option', { name: 'L1 · First Floor', exact: true }).click();
      await page.getByRole('option', { name: 'L2 · Second Floor', exact: true }).click();
      await page.keyboard.press('Escape');

      await page.locator('app-stores input[formcontrolname="shopNumber"]').fill('S-208');
      await page.locator('app-stores input[formcontrolname="contactNumber"]').fill('0124-4550099');
      await page.locator('app-stores button.submit-btn').click();

      await expect(page.locator('.store-table tbody tr', { hasText: 'Timberland Express' })).toContainText(
        'MGF Metropolitan',
      );
      await expect(page.locator('.store-table tbody tr', { hasText: 'Timberland Express' })).toContainText('L2');
      await expect(page.locator('.store-table tbody tr', { hasText: 'Timberland Express' })).toContainText('S-208');

      await page.reload();
      await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
      await page.locator('app-store-admin-list input.admin-search-input').fill('Timberland Express');
      const movedRow = page.locator('.store-table tbody tr', { hasText: 'Timberland Express' });
      await expect(movedRow).toContainText('MGF Metropolitan');
      await expect(movedRow).toContainText('L2');
      await expect(movedRow).toContainText('0124-4550099');
    } finally {
      fs.unlinkSync(tmpImg);
    }
  });
});
