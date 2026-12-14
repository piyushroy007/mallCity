import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

// Tiny valid 1x1 PNG buffer for upload testing (A10)
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test.describe('MC-025 Admin Mall Management (E2E-A06 to E2E-A10)', () => {
  test('creates mall with image upload, edits/renames mall, archives and restores cleanly', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    const tmpImg = path.join(os.tmpdir(), `mc025-mall-${Date.now()}.png`);
    fs.writeFileSync(tmpImg, Buffer.from(TINY_PNG_BASE64, 'base64'));

    try {
      await page.goto('/login');
      await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
      await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
      await page.locator('button[type="submit"]').click();
      await expect(page).toHaveURL(/\/admin/);

      // Switch to Malls tab
      await page.locator('mat-tab-header [role="tab"]', { hasText: 'Malls' }).click();
      await expect(page.locator('.mall-table')).toContainText('Ambience Mall');

      // E2E-A06 + A10: Create new mall in Haryana -> Gurugram with photo upload
      await page.locator('input#mallImgUpload').setInputFiles(tmpImg);
      await page.locator('mat-select[formcontrolname="selectedState"]').click();
      await page.locator('mat-option', { hasText: 'Haryana' }).click();
      await page.locator('mat-select[formcontrolname="selectedCity"]').click();
      await page.locator('mat-option', { hasText: 'Gurugram' }).click();

      await page.locator('app-malls input[formcontrolname="mallName"]').fill('Galleria Center');
      await page.locator('app-malls input[formcontrolname="floorNumber"]').fill('3');
      await page.locator('app-malls input[formcontrolname="street"]').fill('DLF Phase 4 Road');
      await page.locator('app-malls input[formcontrolname="locality"]').fill('Sector 28');
      await page.locator('app-malls textarea[formcontrolname="description"]').fill('Neighborhood shopping complex fixture');
      await page.locator('app-malls button.submit-btn').click();

      await expect(page.locator('.mall-table')).toContainText('Galleria Center');

      // E2E-A08: Edit & rename Galleria Center -> Galleria Plaza across reload
      await page.locator('button[aria-label="Edit Galleria Center"]').click();
      await page.locator('app-malls input[formcontrolname="mallName"]').fill('Galleria Plaza');
      await page.locator('app-malls button.submit-btn').click();
      await expect(page.locator('.mall-table')).toContainText('Galleria Plaza');

      // E2E-A09: Archive Galleria Plaza -> disappears from public discovery -> restore -> returns
      await page.locator('button[aria-label="Archive Galleria Plaza"]').click();
      await expect(page.locator('.mall-table')).toContainText('ARCHIVED');

      await page.goto('/malls?city=Gurugram');
      await expect(page.locator('body')).not.toContainText('Galleria Plaza');

      await page.goto('/admin');
      await page.locator('mat-tab-header [role="tab"]', { hasText: 'Malls' }).click();
      await page.locator('button[aria-label="Restore Galleria Plaza"]').click();
      await expect(page.locator('.mall-table tr', { hasText: 'Galleria Plaza' })).toContainText('ACTIVE');
      await page.goto('/malls?city=Gurugram');
      await expect(page.locator('body')).toContainText('Galleria Plaza');
    } finally {
      fs.unlinkSync(tmpImg);
    }
  });
});
