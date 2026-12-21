import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline, resolveMallIdForE2E } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-043: Responsive Layouts, Central Theme Tokens & Ad Slots (Q01–Q03)', () => {
  test('E2E-Q01: renders public and admin routes without horizontal overflow at 360px, 768px, and 1440px and provides mobile nav menu', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await attachApiFixturesIfOffline(page);
    const ambienceMallId = await resolveMallIdForE2E(
      page,
      'mall-ambience-ggn',
      'Ambience Mall',
      'Gurugram',
    );

    const viewports = [
      { width: 360, height: 780 },
      { width: 640, height: 360 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
    ];

    const publicRoutes = [
      '/',
      '/malls?city=Gurugram',
      '/malls/ambience-mall',
      '/shops?city=Gurugram',
      `/shops/nike?mallId=${ambienceMallId}`,
      '/dining',
      '/brands/zara?city=Gurugram',
      '/search?q=Nike&city=Gurugram',
      '/login',
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const routePath of publicRoutes) {
        await page.goto(routePath);
        await expect(page.locator('app-header')).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(overflow, `Overflow detected on ${routePath} at ${vp.width}x${vp.height}`).toBe(false);
      }
    }

    // Verify phone viewport exposes accessible mobile navigation menu
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('/');
    const mobileMenuBtn = page.locator('button.mobile-nav-trigger');
    await expect(mobileMenuBtn).toBeVisible();
    await mobileMenuBtn.click();
    await expect(page.getByRole('menuitem', { name: 'Malls' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Brands' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Search' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Verify Admin console renders without page overflow across phone, tablet, and desktop
    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    for (const adminVp of [
      { width: 360, height: 780 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(adminVp);
      await expect(page.locator('app-admin-overview-dashboard')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Admin overflow at ${adminVp.width}x${adminVp.height}`).toBe(false);
    }
  });

  test('E2E-Q02: central CSS custom property theme edit cascades across rendered controls cleanly', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);
    await page.goto('/malls?city=Gurugram');

    await page.evaluate(() => {
      document.documentElement.style.setProperty('--color-primary', 'rgb(12, 74, 110)');
    });

    const primaryHighlight = await page
      .locator('.highlight-city')
      .evaluate((el) => getComputedStyle(el).color);
    expect(primaryHighlight).toBe('rgb(12, 74, 110)');
  });

  test('E2E-Q03: disables all ad slots by default with full content width and shows labeled reserved placements in preview while hiding sidebars on phones', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    // 1) Default state: ad slots collapsed / disabled -> full content width
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/malls?city=Gurugram');
    await expect(page.locator('[data-ad-placement]')).toHaveCount(0);

    const defaultWidth = await page.evaluate(
      () => document.querySelector('main.main-content')?.getBoundingClientRect().width || 0,
    );
    expect(defaultWidth).toBeGreaterThanOrEqual(1400);

    // 2) Desktop preview (?adSlots=preview): top banner, left/right sidebars, sponsored & in-feed visible with Paid label + reserved dimensions
    await page.goto('/malls?city=Gurugram&adSlots=preview');
    await expect(page.locator('[data-ad-placement="top-banner"]')).toBeVisible();
    await expect(page.locator('[data-ad-placement="left-sidebar"]')).toBeVisible();
    await expect(page.locator('[data-ad-placement="right-sidebar"]')).toBeVisible();
    await expect(page.locator('[data-ad-placement="sponsored-mall"]')).toBeVisible();
    await expect(page.locator('[data-ad-placement="in-feed"]')).toBeVisible();
    await expect(page.locator('[data-ad-placement="top-banner"] .sponsored-badge')).toHaveText(
      /sponsored/i,
    );

    const bannerBox = await page.locator('[data-ad-placement="top-banner"]').boundingBox();
    expect(bannerBox?.height ?? 0).toBeGreaterThanOrEqual(80);
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(desktopOverflow).toBe(false);

    // 3) Phone preview (?adSlots=preview): sidebars strictly hidden on phone (360px), in-feed & top banner stay clean without overflow
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('/shops?city=Gurugram&adSlots=preview');
    await expect(page.locator('[data-ad-placement="top-banner"]')).toBeVisible();
    await expect(page.locator('[data-ad-placement="sponsored-shop"]')).toBeVisible();
    await expect(page.locator('[data-ad-placement="in-feed"]')).toBeVisible();
    await expect(page.locator('[data-ad-placement="left-sidebar"]')).toBeHidden();
    await expect(page.locator('[data-ad-placement="right-sidebar"]')).toBeHidden();

    const phoneOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(phoneOverflow).toBe(false);
  });
});
