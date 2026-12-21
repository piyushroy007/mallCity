import { expect, test } from '@playwright/test';
import {
  buildSeedCategoryList,
  expandCategoryFilterSet,
  normalizeFloorCode,
  paginateArray,
  ShopDetailResponseDTO,
  ShopDTO,
} from '@mallcity/shared';
import { FIXTURE_MALLS } from './fixtures/catalog-fixtures';
import { attachApiFixturesIfOffline, IS_LIVE_E2E, resolveMallIdForE2E } from './fixtures/mock-api';

const NIKE_RICH: ShopDTO = {
  id: 'shop-nike-ambience',
  name: 'Nike',
  slug: 'nike',
  city: 'Gurugram',
  mallId: 'mall-ambience-ggn',
  mallName: 'Ambience Mall',
  shopNumber: 'F-124',
  floorNo: 'L1',
  floorCodes: ['L1'],
  zone: 'Atrium West',
  shopType: 'Sports shoes',
  description: 'Sports shoes for men, women, and kids alongside sportswear.',
  shopImg: 'assets/images/m1.jpg',
  contactNumber: '0124-4001124',
  contact: {
    phone: '0124-4001124',
    email: 'nike.ambience@example.com',
    website: 'https://www.nike.com',
  },
  offerings: [
    {
      categoryId: 'cat-sports-shoes',
      categorySlug: 'sports-shoes',
      categoryName: 'Sports shoes',
      audiences: ['MEN', 'WOMEN', 'KIDS'],
    },
    {
      categoryId: 'cat-sportswear',
      categorySlug: 'sportswear',
      categoryName: 'Sportswear',
      audiences: ['MEN', 'WOMEN'],
    },
  ],
  hoursMode: 'OVERRIDE',
  openingHours: [
    { day: 'MON', intervals: [{ open: '10:00', close: '21:30' }] },
    { day: 'SAT', intervals: [{ open: '10:00', close: '22:00' }] },
  ],
  status: 'ACTIVE',
};

const CROMA_NO_PHONE: ShopDTO = {
  id: 'shop-croma-ambience',
  name: 'Croma',
  slug: 'croma',
  city: 'Gurugram',
  mallId: 'mall-ambience-ggn',
  mallName: 'Ambience Mall',
  shopNumber: 'T-318',
  floorNo: 'L3',
  floorCodes: ['L3'],
  shopType: 'Electronics',
  description: 'Electronics superstore carrying mobiles, laptops, and audio equipment.',
  shopImg: '/broken-shop-image.jpg',
  offerings: [
    {
      categoryId: 'cat-electronics',
      categorySlug: 'electronics',
      categoryName: 'Electronics',
      audiences: ['MEN', 'WOMEN'],
    },
  ],
  status: 'ACTIVE',
};

test.describe('MC-039: Outlet Details, Contact Actions & Directory Share', () => {
  test.beforeEach(async ({ page }) => {
    await attachApiFixturesIfOffline(page);

    if (!IS_LIVE_E2E) {
      const seedCats = buildSeedCategoryList();
      const outletList: ShopDTO[] = [NIKE_RICH, CROMA_NO_PHONE];

      await page.route('**/api/v1/shop**', async (route) => {
        const url = new URL(route.request().url());
        if (route.request().method() !== 'GET') {
          return route.fallback();
        }

        const detailMatch = url.pathname.match(/^\/api\/v1\/shops?\/([^/]+)$/);
        if (detailMatch) {
          const idOrSlug = decodeURIComponent(detailMatch[1]);
          const matched = outletList.find((s) => s.id === idOrSlug || s.slug === idOrSlug);
          if (!matched) {
            return route.fulfill({ status: 404, json: { message: 'Shop not found' } });
          }
          const detail: ShopDetailResponseDTO = {
            shop: {
              ...matched,
              openingStatus: { status: 'OPEN', isOpen: true, label: 'Open now', source: 'OUTLET_WEEKLY' },
            },
            mall: {
              ...FIXTURE_MALLS[0],
              addressDetails: { street: 'NH 48, Ambience Island', locality: 'DLF Phase 3', postalCode: '122002' },
            },
            brand:
              matched.slug === 'nike'
                ? { id: 'brand-nike', name: 'Nike', slug: 'nike', website: 'https://www.nike.com', isActive: true }
                : undefined,
            directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=28.5048,77.0972',
          };
          return route.fulfill({ json: detail });
        }

        if (url.pathname !== '/api/v1/shop' && url.pathname !== '/api/v1/shops') {
          return route.fallback();
        }
        if (url.searchParams.get('mallId') !== 'mall-ambience-ggn') {
          return route.fallback();
        }

        const q = (url.searchParams.get('q') || '').trim().toLowerCase();
        const floor = url.searchParams.get('floor') ? normalizeFloorCode(url.searchParams.get('floor')!) : '';
        const catParams = url.searchParams.getAll('category');
        const expanded = expandCategoryFilterSet(seedCats, catParams);
        const catSlugs = new Set(expanded.categorySlugs);

        const filtered = outletList.filter((s) => {
          if (floor && !(s.floorCodes || []).includes(floor)) return false;
          if (catSlugs.size > 0 && !(s.offerings || []).some((o) => catSlugs.has(o.categorySlug || ''))) {
            return false;
          }
          if (q && !`${s.name} ${s.shopNumber || ''} ${s.description}`.toLowerCase().includes(q)) {
            return false;
          }
          return true;
        });

        return route.fulfill({
          json: paginateArray(filtered, {
            page: Number(url.searchParams.get('page')) || 1,
            limit: Number(url.searchParams.get('limit')) || 12,
          }),
        });
      });
    }
  });

  test('E2E-P13/P14/P15: handles broken card image fallback, omits empty phone rows, renders full outlet details, and returns to filtered mall', async ({
    page,
  }) => {
    const ambienceMallId = await resolveMallIdForE2E(
      page,
      'mall-ambience-ggn',
      'Ambience Mall',
      'Gurugram',
    );
    await page.goto(`/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall`);

    // E2E-P13 & E2E-P14: Nike shows phone link; Croma has no phone row & keeps card visible despite broken image
    const nikeCard = page.locator('.shop-card', { hasText: 'Nike' }).first();
    await expect(nikeCard).toBeVisible();
    await expect(nikeCard.locator('.phone-row a[href="tel:0124-4001124"]')).toBeVisible();

    const cromaCard = page.locator('.shop-card', { hasText: 'Croma' }).first();
    await expect(cromaCard).toBeVisible();
    await expect(cromaCard.locator('.phone-row')).toHaveCount(0);
    if (!IS_LIVE_E2E) {
      await expect(cromaCard.locator('img')).toHaveAttribute('src', /assets\/images\/m1\.jpg/);
    }

    // E2E-P15: Filter directory then click into outlet detail page and return cleanly to filtered directory
    await page.locator('.floor-tabs .floor-pill[data-floor-code="L1"]').click();
    await expect(page).toHaveURL(/floor=L1/);
    await nikeCard.locator('a.details-btn').click();

    await expect(page).toHaveURL(/\/shops\/(?:shop-nike-ambience|nike|[0-9a-f]{24})/i);
    await expect(page.locator('h1')).toHaveText('Nike');
    await expect(page.locator('.fact-list')).toContainText('Unit F-124');
    await expect(page.locator('.fact-list')).toContainText('L1 · First Floor');
    await expect(page.locator('.fact-list')).toContainText('NH 48');
    await expect(page.locator('#outlet-offerings')).toContainText('Sports shoes');
    await expect(page.locator('#outlet-offerings')).toContainText('Kids');
    await expect(page.locator('.contact-actions a[href="tel:0124-4001124"]')).toBeVisible();
    await expect(page.locator('.contact-actions a[href="mailto:nike.ambience@example.com"]')).toBeVisible();
    await expect(page.locator('.contact-actions a[href="https://www.nike.com"]')).toBeVisible();
    await expect(page.locator('#outlet-hours')).toContainText('10:00');

    // Return preserves prior floor=L1 filter on Ambience Mall
    await page.locator('button', { hasText: 'Back to Mall Directory' }).click();
    await expect(page).toHaveURL(new RegExp(`/shops\\?.*mallId=${ambienceMallId}.*floor=L1`));

    // Direct cold deep-link to outlet slug works and returns to mall directory cleanly
    await page.goto(`/shops/nike?mallId=${ambienceMallId}`);
    await expect(page.locator('h1')).toHaveText('Nike');
    await page.locator('button', { hasText: 'Share' }).click();
    await expect(page.locator('button', { hasText: 'Link Copied' })).toBeVisible();
    await page.locator('button', { hasText: 'Back to Mall Directory' }).click();
    await expect(page).toHaveURL(new RegExp(`/shops\\?mallId=${ambienceMallId}`));

    // 404 state for unknown outlet
    await page.goto('/shops/nonexistent-outlet-xyz');
    await expect(page.getByRole('heading', { name: 'Outlet not found' })).toBeVisible();
  });

  test('E2E-P19: combines directory search, floor, and category, copies share URL, and opens identically in a new session', async ({
    page,
    context,
  }) => {
    const ambienceMallId = await resolveMallIdForE2E(
      page,
      'mall-ambience-ggn',
      'Ambience Mall',
      'Gurugram',
    );
    await page.goto(`/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall`);

    // Combine search q + floor + category
    await page.locator('input[aria-label="Search stores in directory"]').fill('Nike');
    await page.locator('button.directory-search-submit').click();
    await expect(page).toHaveURL(/q=Nike/);

    await page.locator('.floor-tabs .floor-pill[data-floor-code="L1"]').click();
    await page.locator('.category-filter button.filter-btn').click();
    await page.locator('[data-category-slug="footwear"]').click();

    await expect(page).toHaveURL(/floor=L1/);
    await expect(page).toHaveURL(/category=footwear/);
    await expect(page.locator('.sub-text')).toContainText('1 matching');
    await expect(page.locator('.shop-card', { hasText: 'Nike' })).toHaveCount(1);

    // Click Share button cleanly
    await page.locator('button[aria-label="Share directory link"]').click();
    await expect(page.locator('button[aria-label="Share directory link"]')).toContainText('Link Copied');

    const sharedUrl = page.url();

    // Open copied directory URL in a new page session and verify filters, count & back navigation
    const secondPage = await context.newPage();
    if (!IS_LIVE_E2E) {
      await attachApiFixturesIfOffline(secondPage);
      await secondPage.route('**/api/v1/shop**', async (route) => {
        const url = new URL(route.request().url());
        if (url.pathname !== '/api/v1/shop' && url.pathname !== '/api/v1/shops') {
          return route.fallback();
        }
        return route.fulfill({
          json: paginateArray([NIKE_RICH], { page: 1, limit: 12 }),
        });
      });
    }

    await secondPage.goto(sharedUrl);
    await expect(secondPage.locator('input[aria-label="Search stores in directory"]')).toHaveValue('Nike');
    await expect(secondPage.locator('.floor-tabs .floor-pill[data-floor-code="L1"]')).toHaveClass(/active/);
    await expect(secondPage.locator('.sub-text')).toContainText('1 matching');
    await expect(secondPage.locator('.shop-card', { hasText: 'Nike' })).toHaveCount(1);
    await secondPage.close();
  });
});
