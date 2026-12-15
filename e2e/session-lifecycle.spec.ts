import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline, createTestJwt, IS_LIVE_E2E } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-004 Auth Session Lifecycle (Login, Reload, Expiry, Logout, Admin Access)', () => {
  test('supports admin login, reload persistence, expiry rejection, and clean logout', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    // 1. Login as admin via /login UI
    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/admin/);

    // 2. Page reload preserves admin session and route
    await page.reload();
    await expect(page).toHaveURL(/\/admin/);
    const storedToken = await page.evaluate(() => localStorage.getItem('authToken'));
    expect(storedToken).toBeTruthy();

    // 3. Token expiry blocks /admin on route activation and redirects to /login
    const expiredToken = createTestJwt({
      userId: 'expired-admin',
      email: ADMIN_EMAIL,
      role: 'admin',
      expOffsetSeconds: -300,
    });
    await page.evaluate((token) => localStorage.setItem('authToken', token), expiredToken);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login/);

    // 4. Re-authenticate, then log out -> clears session while public browsing works
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    await page.locator('header button', { hasText: 'Log out' }).click();
    await expect(page).toHaveURL(/\/$/);
    const clearedToken = await page.evaluate(() => localStorage.getItem('authToken'));
    expect(clearedToken).toBeNull();

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login/);

    // 5. Stale currentUser without valid/unexpired token is purged on startup (ADR 007)
    await page.evaluate((expired) => {
      localStorage.setItem('authToken', expired);
      localStorage.setItem(
        'currentUser',
        JSON.stringify({ id: 'stale', email: 'admin@mallcity.com', role: 'admin' }),
      );
    }, expiredToken);
    await page.goto('/');
    const purgedUser = await page.evaluate(() => localStorage.getItem('currentUser'));
    const purgedToken = await page.evaluate(() => localStorage.getItem('authToken'));
    expect(purgedUser).toBeNull();
    expect(purgedToken).toBeNull();
  });

  test('denies /admin navigation to authenticated non-admin regular user', async ({ page }) => {
    await attachApiFixturesIfOffline(page);

    if (IS_LIVE_E2E) {
      // Register a disposable regular user in live mode (admin already exists from seed:admin)
      const unique = Date.now();
      await page.goto('/login');
      await page.locator('.toggle-btn').click();
      await page.locator('input[formcontrolname="name"]').fill('Regular Shopper');
      await page.locator('input[formcontrolname="username"]').fill(`shopper${unique}`);
      await page.locator('input[formcontrolname="email"]').fill(`shopper${unique}@example.com`);
      await page.locator('input[formcontrolname="password"]').fill('Shopper@123');
      await page.locator('input[formcontrolname="confirmPassword"]').fill('Shopper@123');
      await page.locator('button[type="submit"]').click();
    } else {
      await page.goto('/login');
      await page.locator('input[formcontrolname="email"]').fill('user@mallcity.com');
      await page.locator('input[formcontrolname="password"]').fill('Password123');
      await page.locator('button[type="submit"]').click();
    }

    await expect(page).toHaveURL(/\/$/);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/$/);
  });
});
