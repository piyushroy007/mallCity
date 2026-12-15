import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline } from './fixtures/mock-api';
import { FIXTURE_MALLS } from './fixtures/catalog-fixtures';

test.describe('MC-035: City Mall Discovery Controls & Coverage Badges', () => {
  test('E2E-P04/P05/P06/P07: renders city malls, floor counts, coverage badges, image fallback, and empty city CTA', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    // Override mall endpoint cleanly with broken image on one mall + verified/partial/unknown coverage
    const nowDay = new Date().getDay();
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
    const allDayOpen = days.map((day) => ({
      day,
      isClosed: false,
      intervals: [{ open: '00:00', close: '23:59' }],
    }));

    const augmentedMalls = [
      {
        ...FIXTURE_MALLS[0],
        activeShopCount: 15,
        openingStatus: { status: 'OPEN', summary: 'Open today 00:00-23:59' },
        openingHours: allDayOpen,
      },
      {
        ...FIXTURE_MALLS[1],
        mallImg: '/broken-image-does-not-exist.jpg',
        coverage: 'partial' as const,
        activeShopCount: 8,
        openingStatus: { status: 'CLOSED', summary: 'Closed' },
      },
      {
        id: 'mall-unknown-ggn',
        name: 'Sahara Mall',
        slug: 'sahara-mall',
        cityId: 'city-gurugram',
        city: 'Gurugram',
        cityCode: 101,
        description: 'Legacy MG Road shopping mall.',
        address: 'MG Road, Sector 28, 122002',
        mallImg: 'assets/images/m3.jpg',
        noOffloor: 3,
        status: 'ACTIVE' as const,
        coverage: 'unknown' as const,
        activeShopCount: 25,
        openingStatus: { status: 'UNKNOWN', summary: 'Hours unavailable' },
      },
    ];

    await page.route('**/api/v1/mall*', (route) => {
      const url = new URL(route.request().url());
      if (url.pathname !== '/api/v1/mall' && url.pathname !== '/api/v1/malls') {
        return route.continue();
      }
      const city = (url.searchParams.get('city') || '').toLowerCase();
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const openNow = url.searchParams.get('openNow') === 'true';
      const sort = url.searchParams.get('sort') || 'name';

      let list = augmentedMalls.filter((m) => (!city || m.city.toLowerCase() === city));
      if (q) {
        list = list.filter((m) => `${m.name} ${m.address}`.toLowerCase().includes(q));
      }
      if (openNow) {
        list = list.filter((m) => m.openingStatus?.status === 'OPEN');
      }
      list.sort((a, b) =>
        sort === 'stores' ? b.activeShopCount - a.activeShopCount : a.name.localeCompare(b.name),
      );
      return route.fulfill({
        json: {
          items: list,
          meta: {
            page: 1,
            limit: 12,
            total: list.length,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        },
      });
    });

    await page.goto('/malls?city=Gurugram');
    await expect(page.locator('.result-count-pill')).toContainText('3 malls found');
    await expect(page.getByText('Verified catalog')).toBeVisible();
    await expect(page.getByText('Partial catalog')).toBeVisible();
    await expect(page.getByText('Coverage unknown')).toBeVisible();
    await expect(page.getByText('3 Floors').first()).toBeVisible();

    // Verify broken mall image falls back to assets/images/m1.jpg without hiding card
    const brokenImg = page.locator('app-card', { hasText: 'MGF Metropolitan' }).locator('img');
    await expect(brokenImg).toBeVisible();
    await expect(brokenImg).toHaveAttribute('src', /assets\/images\/m1\.jpg/);

    // E2E-P24: Search by mall name
    const searchInput = page.locator('input[aria-label="Search malls by name or locality"]');
    await searchInput.fill('Ambience');
    await expect(page.locator('.result-count-pill')).toContainText('1 mall found');
    await expect(page.locator('app-card')).toHaveCount(1);
    await searchInput.fill('');
    await expect(page.locator('.result-count-pill')).toContainText('3 malls found');

    // E2E-P24: Sort by active stores -> Sahara Mall (25) first, Ambience Mall (15) second
    await page.locator('select[aria-label="Sort malls by"]').selectOption('stores');
    await expect(page.locator('app-card .card-title').nth(0)).toContainText('Sahara Mall');
    await expect(page.locator('app-card .card-title').nth(1)).toContainText('Ambience Mall');

    // E2E-P24: Open now excludes closed and unknown-hours malls
    await page.locator('button.filter-pill', { hasText: 'Open now' }).click();
    await expect(page.locator('.result-count-pill')).toContainText('1 mall found');
    await expect(page.locator('app-card .card-title').first()).toContainText('Ambience Mall');

    // Clear filters restores all 3 malls
    await page.getByRole('button', { name: 'Clear Filters' }).click();
    await expect(page.locator('.result-count-pill')).toContainText('3 malls found');

    // E2E-P04: Empty city shows helpful CTA to choose another city
    await page.goto('/malls?city=EmptyCity');
    await expect(page.getByText('No malls found for EmptyCity')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose Another City' })).toBeVisible();
    expect(nowDay).toBeGreaterThanOrEqual(0);
  });
});
