import { expect, Page, test } from '@playwright/test';
import { FIXTURE_CITIES, FIXTURE_MALLS, FIXTURE_SHOPS } from './fixtures/catalog-fixtures';

const IS_LIVE_API = process.env.E2E_MODE === 'live';

async function attachApiFixturesIfOffline(page: Page): Promise<void> {
  if (IS_LIVE_API) {
    return;
  }

  await page.route('http://localhost:5000/api/**', async (route) => {
    const reqUrl = new URL(route.request().url());
    const pathname = reqUrl.pathname;

    if (pathname.endsWith('/health')) {
      return route.fulfill({ json: { status: 'ok' } });
    }

    if (pathname === '/api/v1/city' || pathname === '/api/v1/cities') {
      return route.fulfill({ json: FIXTURE_CITIES });
    }

    if (pathname === '/api/v1/mall' || pathname === '/api/v1/malls') {
      const cityParam = (reqUrl.searchParams.get('city') || '').toLowerCase();
      const filtered = cityParam
        ? FIXTURE_MALLS.filter((m) => m.city.toLowerCase() === cityParam)
        : FIXTURE_MALLS;
      return route.fulfill({ json: filtered });
    }

    if (pathname === '/api/v1/shop' || pathname === '/api/v1/shops') {
      const mallId = reqUrl.searchParams.get('mallId');
      const cityParam = (reqUrl.searchParams.get('city') || '').toLowerCase();
      const mallName = (reqUrl.searchParams.get('mallName') || '').toLowerCase();

      const filtered = FIXTURE_SHOPS.filter((shop) => {
        if (mallId && shop.mallId !== mallId) return false;
        if (cityParam && shop.city.toLowerCase() !== cityParam) return false;
        if (mallName && shop.mallName.toLowerCase() !== mallName) return false;
        return true;
      });
      return route.fulfill({ json: filtered });
    }

    return route.fulfill({ status: 404, json: { message: `Unhandled mock endpoint: ${pathname}` } });
  });
}

test.describe('MallCity E2E Smoke Suite (MC-061 / Q07)', () => {
  test('E2E-P01/P02/P23: loads home signed out, switches city, searches Nike, and opens filtered directory', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await attachApiFixturesIfOffline(page);
    await page.goto('/');

    // Verify Gurugram city and Ambience Mall appear without login redirect.
    const citySelect = page.locator('select[aria-label="Choose city"]');
    await expect(citySelect).toBeVisible();
    await expect(page.getByText('Ambience Mall').first()).toBeVisible();

    // Brand shortcut grid appears below mall cards (P23).
    await expect(page.locator('#brands')).toBeVisible();

    // Search for Nike on the homepage and navigate to Ambience Mall filtered directory.
    const searchInput = page.locator('input[aria-label="Search by city, mall or brand"]');
    await searchInput.fill('Nike');
    await page.locator('form[role="search"] button[aria-label="Search"]').click();

    await expect(page.locator('#matches')).toContainText('Results for');
    await page.locator('#matches a', { hasText: 'Ambience Mall' }).first().click();

    await expect(page).toHaveURL(/\/shops/);
    await expect(page.getByText('Nike').first()).toBeVisible();

    // Reload public directory without login redirect.
    await page.reload();
    await expect(page).toHaveURL(/\/shops/);
    await expect(page.getByText('Nike').first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('E2E-Q02: persists light/dark theme preference across page reloads', async ({ page }) => {
    await attachApiFixturesIfOffline(page);
    await page.goto('/');

    const themeButton = page.locator('button[aria-label="Dark mode"]');
    await expect(themeButton).toBeVisible();
    const initialPressed = await themeButton.getAttribute('aria-pressed');

    await themeButton.click();
    const toggledPressed = initialPressed === 'true' ? 'false' : 'true';
    await expect(themeButton).toHaveAttribute('aria-pressed', toggledPressed);

    await page.reload();
    await expect(themeButton).toHaveAttribute('aria-pressed', toggledPressed);
  });

  test('E2E-A01/A02: redirects unauthenticated visitor from /admin to /login', async ({ page }) => {
    await attachApiFixturesIfOffline(page);
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login/);
  });

  test('E2E-Q01: renders without horizontal overflow across phone, tablet, and desktop widths', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    for (const viewport of [
      { width: 360, height: 780 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.locator('select[aria-label="Choose city"]')).toBeVisible();

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(
        hasHorizontalOverflow,
        `Unexpected horizontal overflow at ${viewport.width}x${viewport.height}`,
      ).toBe(false);
    }
  });
});
