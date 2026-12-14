import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-005: Lazy-Loaded Angular Routes & Chunks', () => {
  test('production build emits separate lazy chunks and Home skips admin code', async ({
    page,
  }) => {
    const distDir = path.resolve(__dirname, '../apps/web/dist/mallcity-web');
    const jsFiles = fs.readdirSync(distDir).filter((f) => f.endsWith('.js'));
    // Expect main, runtime, polyfills + multiple separate lazy feature bundles
    const lazyBundles = jsFiles.filter(
      (f) => !f.startsWith('main.') && !f.startsWith('polyfills.') && !f.startsWith('runtime.'),
    );
    expect(lazyBundles.length).toBeGreaterThanOrEqual(4);

    // Ensure admin-only strings are NOT inside eager main bundle
    const mainBundle = jsFiles.find((f) => f.startsWith('main.'));
    expect(mainBundle).toBeTruthy();
    const mainContents = fs.readFileSync(path.join(distDir, mainBundle!), 'utf8');
    expect(mainContents).not.toContain('Bulk CSV');
    expect(mainContents).not.toContain('Catalog Verification');

    const requestedScripts: string[] = [];
    page.on('request', (req) => {
      if (req.url().endsWith('.js')) {
        requestedScripts.push(path.basename(new URL(req.url()).pathname));
      }
    });

    await attachApiFixturesIfOffline(page);
    await page.goto('/');
    await expect(page.locator('select[aria-label="Choose city"]')).toBeVisible();

    const homeScripts = new Set(requestedScripts);
    expect(homeScripts.size).toBeLessThanOrEqual(4); // runtime, polyfills, main (+ optional common)

    // Navigating to /malls fetches lazy malls bundle cleanly
    await page.goto('/malls?city=Gurugram');
    await expect(page.getByText('Ambience Mall').first()).toBeVisible();
    expect(new Set(requestedScripts).size).toBeGreaterThan(homeScripts.size);
  });

  test('supports direct links, legacy redirects, and protected /admin guard behavior', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    // Legacy redirects
    await page.goto('/core/mallslist?city=Gurugram');
    await expect(page).toHaveURL(/\/malls/);
    await expect(page.getByText('Ambience Mall').first()).toBeVisible();

    await page.goto('/core/shopslist?brand=Nike');
    await expect(page).toHaveURL(/\/shops/);
    await expect(page.getByText('Nike').first()).toBeVisible();

    await page.goto('/auth');
    await expect(page).toHaveURL(/\/login/);

    // Direct /dining preserves route data across lazy load
    await page.goto('/dining');
    await expect(page.getByText('Garden Bistro').first()).toBeVisible();

    // Unauthenticated /admin redirects to /login with returnUrl without loading admin console
    await page.evaluate(() => localStorage.clear());
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login\?returnUrl=%2Fadmin/);

    // Unknown route redirects home cleanly
    await page.goto('/does-not-exist-anywhere');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('select[aria-label="Choose city"]')).toBeVisible();

    // Authenticated admin opens /admin lazy module cleanly
    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole('tab', { name: 'Cities' })).toBeVisible();
  });
});
