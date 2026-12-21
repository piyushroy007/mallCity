import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-033 Admin Bulk CSV/Excel Import (E2E-A20)', () => {
  test('downloads template, flags bad rows in dry-run preview, commits idempotently, and appears in directory', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    const tmpBadCsv = path.join(os.tmpdir(), `mc033-bad-${Date.now()}.csv`);
    const tmpCleanCsv = path.join(os.tmpdir(), `mc033-clean-${Date.now()}.csv`);

    try {
      await page.goto('/login');
      await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
      await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
      await page.locator('button[type="submit"]').click();
      await expect(page).toHaveURL(/\/admin/);

      await page.locator('mat-tab-header [role="tab"]', { hasText: 'Import' }).click();
      await page.locator('app-import mat-select[aria-label="Target mall"]').click();
      await page.getByRole('option', { name: /Ambience Mall/ }).click();

      // Download real CSV & XLSX templates
      const [csvDownload] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('button.download-csv-btn').click(),
      ]);
      expect(csvDownload.suggestedFilename()).toContain('ambience-mall-outlets-template.csv');
      const templatePath = await csvDownload.path();
      expect(templatePath).toBeTruthy();

      const [xlsxDownload] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('button.download-xlsx-btn').click(),
      ]);
      expect(xlsxDownload.suggestedFilename()).toContain('ambience-mall-outlets-template.xlsx');

      const downloadedLines = fs
        .readFileSync(templatePath as string, 'utf8')
        .split(/\r?\n/)
        .filter(Boolean);
      const header = downloadedLines[0];
      const existingDataLine = downloadedLines.find((l) => l.includes('Adidas')) || downloadedLines[1];
      const updatedExistingLine = existingDataLine.replace(/0124-\d+/, '0124-4998877');
      const newOutletLine =
        'ambience-mall-birkenstock,ambience-mall,Birkenstock Craft,,L1-40,L1,West,clothing,MEN;WOMEN,0124-4007700,,ACTIVE,MON 10:00-22:00,Imported ergonomic footwear';
      const badFloorLine =
        'ambience-mall-bad-row,ambience-mall,Broken Floor,,Z99-1,Z99,West,clothing,MEN,0124-000000,,ACTIVE,,Invalid floor test';

      // 1. Upload CSV with invalid floor row -> Preview highlights error & enables error export
      fs.writeFileSync(tmpBadCsv, [header, updatedExistingLine, newOutletLine, badFloorLine].join('\r\n'));
      await page.locator('input#importFileUpload').setInputFiles(tmpBadCsv);
      await page.locator('button.preview-import-btn').click();

      await expect(page.locator('.summary-bar')).toContainText('Create: 1');
      await expect(page.locator('.summary-bar')).toContainText('Update: 1');
      await expect(page.locator('.summary-bar')).toContainText('Errors: 1');
      await expect(page.locator('.import-preview-table')).toContainText('Broken Floor');
      await expect(page.locator('button.export-errors-btn')).toBeVisible();

      // 2. Upload clean CSV -> Preview -> Commit -> Verify idempotency on second Dry Run
      fs.writeFileSync(tmpCleanCsv, [header, updatedExistingLine, newOutletLine].join('\r\n'));
      await page.locator('input#importFileUpload').setInputFiles(tmpCleanCsv);
      await page.locator('button.preview-import-btn').click();

      await expect(page.locator('.summary-bar')).toContainText('Create: 1');
      await expect(page.locator('.summary-bar')).toContainText('Update: 1');
      await expect(page.locator('.summary-bar')).toContainText('Errors: 0');

      await page.locator('button.commit-import-btn').click();
      await expect(page.locator('.commit-banner')).toContainText('1 created, 1 updated');

      // Re-preview identical CSV -> 0 creates, 0 updates (idempotent!)
      await page.locator('button.preview-import-btn').click();
      await expect(page.locator('.summary-bar')).toContainText('Create: 0');
      await expect(page.locator('.summary-bar')).toContainText('Update: 0');

      // Switch to Stores tab and confirm Birkenstock Craft exists
      await page.locator('mat-tab-header [role="tab"]', { hasText: 'Stores' }).click();
      await page.locator('app-store-admin-list input.admin-search-input').fill('Birkenstock Craft');
      await expect(page.locator('.store-table tbody tr', { hasText: 'Birkenstock Craft' })).toBeVisible();
    } finally {
      if (fs.existsSync(tmpBadCsv)) fs.unlinkSync(tmpBadCsv);
      if (fs.existsSync(tmpCleanCsv)) fs.unlinkSync(tmpCleanCsv);
    }
  });
});
