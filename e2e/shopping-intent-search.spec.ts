import { expect, test } from '@playwright/test';
import {
  buildPaginationMeta,
  buildSeedCategoryList,
  parseShoppingIntent,
  rankMallsForIntent,
  ShopDTO,
} from '@mallcity/shared';
import { FIXTURE_CITIES } from './fixtures/catalog-fixtures';
import { attachApiFixturesIfOffline, IS_LIVE_E2E } from './fixtures/mock-api';

const makeP21BengaluruCatalog = () => {
  const malls = [
    {
      id: 'mall-orion-blr',
      name: 'Orion Mall',
      slug: 'orion-mall',
      cityId: 'city-bengaluru',
      city: 'Bengaluru',
      cityCode: 102,
      description: '15 verified sports shoe outlets.',
      address: 'Brigade Gateway, Rajajinagar',
      mallImg: 'assets/images/m2.jpg',
      noOffloor: 5,
      coverage: 'verified' as const,
      status: 'ACTIVE' as const,
    },
    {
      id: 'mall-phoenix-blr',
      name: 'Phoenix Marketcity',
      slug: 'phoenix-marketcity',
      cityId: 'city-bengaluru',
      city: 'Bengaluru',
      cityCode: 102,
      description: '12 verified sports shoe outlets.',
      address: 'Whitefield Main Rd, Mahadevapura',
      mallImg: 'assets/images/m3.jpg',
      noOffloor: 4,
      coverage: 'verified' as const,
      status: 'ACTIVE' as const,
    },
    {
      id: 'mall-nexus-blr',
      name: 'Nexus Koramangala',
      slug: 'nexus-koramangala',
      cityId: 'city-bengaluru',
      city: 'Bengaluru',
      cityCode: 102,
      description: '8 verified sports shoe outlets.',
      address: 'Hosur Rd, Koramangala',
      mallImg: 'assets/images/m4.jpg',
      noOffloor: 4,
      coverage: 'verified' as const,
      status: 'ACTIVE' as const,
    },
    {
      id: 'mall-zero-verified-blr',
      name: 'VR Bengaluru Verified Zero',
      slug: 'vr-bengaluru',
      cityId: 'city-bengaluru',
      city: 'Bengaluru',
      cityCode: 102,
      description: 'Verified mall without matching sports shoe stores.',
      address: 'Whitefield, Bengaluru',
      mallImg: 'assets/images/m1.jpg',
      noOffloor: 3,
      coverage: 'verified' as const,
      status: 'ACTIVE' as const,
    },
    {
      id: 'mall-incomplete-blr',
      name: 'Mantri Square Incomplete',
      slug: 'mantri-square',
      cityId: 'city-bengaluru',
      city: 'Bengaluru',
      cityCode: 102,
      description: 'Directory onboarding in progress.',
      address: 'Malleshwaram, Bengaluru',
      mallImg: 'assets/images/m1.jpg',
      noOffloor: 4,
      coverage: 'unknown' as const,
      status: 'ACTIVE' as const,
    },
  ];

  const buildOutlets = (mallId: string, mallName: string, count: number): ShopDTO[] =>
    Array.from({ length: count }, (_, idx) => ({
      id: `${mallId}-sport-${idx + 1}`,
      name: idx === 0 ? 'Nike' : idx === 1 ? 'Adidas' : `Sport Store ${idx + 1}`,
      slug: idx === 0 ? 'nike' : idx === 1 ? 'adidas' : `sport-store-${idx + 1}`,
      city: 'Bengaluru',
      mallId,
      mallName,
      floorNo: 'L1',
      floorCodes: ['L1'],
      description: 'Verified sports footwear store.',
      shopType: 'Sports shoes',
      offerings: [
        {
          categoryId: 'cat-sports-shoes',
          categorySlug: 'sports-shoes',
          categoryName: 'Sports shoes',
          audiences: ['MEN', 'WOMEN', 'KIDS'],
        },
      ],
      shopImg: 'assets/images/m1.jpg',
      status: 'ACTIVE',
    }));

  const shops = [
    ...buildOutlets('mall-orion-blr', 'Orion Mall', 15),
    ...buildOutlets('mall-phoenix-blr', 'Phoenix Marketcity', 12),
    ...buildOutlets('mall-nexus-blr', 'Nexus Koramangala', 8),
  ];

  return { malls, shops };
};

test.describe('MC-059: Shopping Intent Ranked Search (E2E-P21)', () => {
  test('E2E-P21: routes Home question to /search, ranks 15/12/8/verified-0/unknown Bengaluru malls with no Gurgaon leakage, carries filter on click, and handles uncovered cities', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    if (!IS_LIVE_E2E) {
      const { malls: blrMalls, shops: blrShops } = makeP21BengaluruCatalog();
      const seedCats = buildSeedCategoryList();
      const seedBrands = [
        { id: 'brand-nike', name: 'Nike', slug: 'nike', isActive: true },
        { id: 'brand-adidas', name: 'Adidas', slug: 'adidas', isActive: true },
      ];

      await page.route('**/api/v1/search*', async (route) => {
        const url = new URL(route.request().url());
        const q = url.searchParams.get('q') || '';
        const city = url.searchParams.get('city') || '';
        const onlyMatches = url.searchParams.get('onlyMatches') === 'true';

        if (city.toLowerCase() === 'pune' || q.toLowerCase().includes('in pune')) {
          return route.fulfill({
            json: {
              query: q,
              parsedIntent: parseShoppingIntent({
                query: q,
                cities: FIXTURE_CITIES,
                categories: seedCats,
                brands: seedBrands,
              }),
              unavailableCity: 'Pune',
              onlyMatches,
              totalMatchedMalls: 0,
              rankedMalls: [],
              meta: buildPaginationMeta(0, 1, 20),
            },
          });
        }

        const parsed = parseShoppingIntent({
          query: q,
          cities: FIXTURE_CITIES,
          categories: seedCats,
          brands: seedBrands,
        });
        if (parsed.cityQuery === 'bangalore' || city.toLowerCase() === 'bengaluru') {
          const rankedAll = rankMallsForIntent({
            malls: blrMalls,
            shops: blrShops,
            categories: seedCats,
            brands: seedBrands,
            parsedIntent: parsed,
          });
          const visible = onlyMatches
            ? rankedAll.filter((r) => r.matchState === 'MATCH')
            : rankedAll;
          return route.fulfill({
            json: {
              query: q,
              parsedIntent: parsed,
              city: FIXTURE_CITIES[1],
              onlyMatches,
              totalMatchedMalls: 3,
              topRecommendation: 'Orion Mall leads with 15 verified matching outlets.',
              rankedMalls: visible,
              meta: buildPaginationMeta(visible.length, 1, 20),
            },
          });
        }

        return route.fallback();
      });

      await page.route('**/api/v1/shop**', async (route) => {
        const url = new URL(route.request().url());
        if (
          (url.pathname === '/api/v1/shop' || url.pathname === '/api/v1/shops') &&
          url.searchParams.get('mallId') === 'mall-orion-blr'
        ) {
          const matching = blrShops.filter((s) => s.mallId === 'mall-orion-blr');
          return route.fulfill({
            json: {
              items: matching.slice(0, 12),
              meta: buildPaginationMeta(matching.length, 1, 12),
            },
          });
        }
        return route.fallback();
      });
    }

    // Ask the P21 question on Home -> routes to /search cleanly
    await page.goto('/');
    const searchInput = page.locator('input[aria-label="Search by city, mall or brand"]');
    await searchInput.fill('I want to buy sports shoes in Bangalore. Which mall should I visit?');
    await page.keyboard.press('Escape');
    await page.locator('form[role="search"] button[aria-label="Search"]').click();

    await expect(page).toHaveURL(/\/search\?q=/);
    await expect(page.locator('#parsed-intent-chips')).toContainText('Bengaluru');
    await expect(page.locator('#parsed-intent-chips')).toContainText('Sports shoes');
    await expect(page.locator('#top-recommendation')).toContainText('Orion Mall');

    if (!IS_LIVE_E2E) {
      // Check all 5 Bengaluru malls in descending verified count order, zero, then unknown coverage
      const namesInOrder = await page.locator('.ranked-mall-card h2').allTextContents();
      expect(namesInOrder).toEqual([
        'Orion Mall',
        'Phoenix Marketcity',
        'Nexus Koramangala',
        'VR Bengaluru Verified Zero',
        'Mantri Square Incomplete',
      ]);

      await expect(page.locator('.ranked-mall-card').nth(0)).toContainText('15 matching outlets');
      await expect(page.locator('.ranked-mall-card').nth(1)).toContainText('12 matching outlets');
      await expect(page.locator('.ranked-mall-card').nth(2)).toContainText('8 matching outlets');
      await expect(page.locator('.ranked-mall-card').nth(3)).toContainText('0 verified matches');
      await expect(page.locator('.ranked-mall-card').nth(4)).toContainText('Unknown / partial coverage');
    }

    // No Gurgaon leakage on Bengaluru intent results
    await expect(page.locator('#ranked-malls')).not.toContainText('Ambience Mall');

    // Toggle "Only malls with matches" hides zero-match malls
    await page.locator('[data-only-matches="true"]').click();
    await expect(page).toHaveURL(/onlyMatches=true/);
    if (!IS_LIVE_E2E) {
      await expect(page.locator('.ranked-mall-card')).toHaveCount(3);
    }

    // Click Orion Mall "Explore Matching Stores" -> carries sports-shoes category filter into /shops
    await page
      .locator('.ranked-mall-card', { hasText: 'Orion Mall' })
      .first()
      .locator('a.explore-matching-btn')
      .click();
    await expect(page).toHaveURL(/\/shops\?.*mallId=mall-orion-blr|\/shops\?.*category=sports-shoes/);
    await expect(page).toHaveURL(/category=sports-shoes/);

    // Uncovered city returns honest unavailable-city message without inventing malls
    await page.goto('/search?city=Jaipur&q=sports%20shoes%20in%20Jaipur');
    await expect(page.locator('#unavailable-city-state')).toContainText('Catalog not available yet');
    await expect(page.locator('#unavailable-city-state')).toContainText('Jaipur');
  });
});
