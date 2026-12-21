import { expect, test } from '@playwright/test';
import {
  AUDIENCE_CODES,
  AudienceCode,
  buildSeedCategoryList,
  expandCategoryFilterSet,
  normalizeFloorCode,
  normalizeSlug,
  paginateArray,
  ShopDTO,
  ShopOfferingDTO,
} from '@mallcity/shared';
import { attachApiFixturesIfOffline, IS_LIVE_E2E, resolveMallIdForE2E } from './fixtures/mock-api';

const AMBIENCE_DIRECTORY_FIXTURE: ShopDTO[] = [
  {
    id: 'shop-nike-ambience',
    name: 'Nike',
    slug: 'nike',
    city: 'Gurugram',
    mallId: 'mall-ambience-ggn',
    mallName: 'Ambience Mall',
    shopNumber: 'F-124',
    floorNo: 'L1',
    floorCodes: ['L1'],
    shopType: 'Sports shoes',
    offerings: [
      { categoryId: 'cat-sports-shoes', categorySlug: 'sports-shoes', categoryName: 'Sports shoes', audiences: ['MEN', 'WOMEN', 'KIDS'] },
      { categoryId: 'cat-sportswear', categorySlug: 'sportswear', categoryName: 'Sportswear', audiences: ['MEN', 'WOMEN'] },
    ],
    description: 'Sports shoes for men, women, and kids alongside sportswear.',
    shopImg: 'assets/images/m1.jpg',
    status: 'ACTIVE',
  },
  {
    id: 'shop-adidas-ambience',
    name: 'Adidas',
    slug: 'adidas',
    city: 'Gurugram',
    mallId: 'mall-ambience-ggn',
    mallName: 'Ambience Mall',
    shopNumber: 'T-312',
    floorNo: 'L3',
    floorCodes: ['L3'],
    shopType: 'Sports shoes',
    offerings: [
      { categoryId: 'cat-sports-shoes', categorySlug: 'sports-shoes', categoryName: 'Sports shoes', audiences: ['MEN', 'WOMEN'] },
      { categoryId: 'cat-sportswear', categorySlug: 'sportswear', categoryName: 'Sportswear', audiences: ['MEN', 'WOMEN'] },
    ],
    description: 'Adult sports shoes and performance sportswear.',
    shopImg: 'assets/images/m2.jpg',
    status: 'ACTIVE',
  },
  {
    id: 'shop-bata-ambience',
    name: 'Bata',
    slug: 'bata',
    city: 'Gurugram',
    mallId: 'mall-ambience-ggn',
    mallName: 'Ambience Mall',
    shopNumber: 'G-08',
    floorNo: 'G',
    floorCodes: ['G'],
    shopType: 'Footwear',
    offerings: [
      { categoryId: 'cat-footwear', categorySlug: 'footwear', categoryName: 'Footwear', audiences: ['MEN', 'WOMEN', 'KIDS'] },
      { categoryId: 'cat-accessories', categorySlug: 'accessories', categoryName: 'Accessories', audiences: ['MEN', 'WOMEN'] },
    ],
    description: 'Footwear for men, women, and kids alongside everyday accessories.',
    shopImg: 'assets/images/m3.jpg',
    status: 'ACTIVE',
  },
  {
    id: 'shop-zara-ambience',
    name: 'Zara',
    slug: 'zara',
    city: 'Gurugram',
    mallId: 'mall-ambience-ggn',
    mallName: 'Ambience Mall',
    shopNumber: 'S-204',
    floorNo: 'L2',
    floorCodes: ['L2'],
    shopType: 'Clothing',
    offerings: [
      { categoryId: 'cat-footwear', categorySlug: 'footwear', categoryName: 'Footwear', audiences: ['MEN', 'WOMEN'] },
      { categoryId: 'cat-clothing', categorySlug: 'clothing', categoryName: 'Clothing', audiences: ['MEN', 'WOMEN', 'KIDS'] },
    ],
    description: 'Adult footwear and clothing for men, women, and kids.',
    shopImg: 'assets/images/m4.jpg',
    status: 'ACTIVE',
  },
  {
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
    offerings: [
      { categoryId: 'cat-electronics', categorySlug: 'electronics', categoryName: 'Electronics', audiences: ['MEN', 'WOMEN'] },
    ],
    description: 'Consumer electronics, laptops, and mobile devices.',
    shopImg: 'assets/images/m1.jpg',
    status: 'ACTIVE',
  },
  {
    id: 'shop-kfc-ambience',
    name: 'KFC',
    slug: 'kfc',
    city: 'Gurugram',
    mallId: 'mall-ambience-ggn',
    mallName: 'Ambience Mall',
    shopNumber: 'FC-301',
    floorNo: 'L3',
    floorCodes: ['L3'],
    shopType: 'Fast food',
    offerings: [
      { categoryId: 'cat-fast-food', categorySlug: 'fast-food', categoryName: 'Fast food', audiences: ['MEN', 'WOMEN', 'KIDS'] },
    ],
    description: 'Quick-service restaurant in the food court.',
    shopImg: 'assets/images/m2.jpg',
    status: 'ACTIVE',
  },
];

test.describe('MC-038: Category & Audience $elemMatch Filters (E2E-P11, E2E-P12)', () => {
  test.beforeEach(async ({ page }) => {
    await attachApiFixturesIfOffline(page);

    if (!IS_LIVE_E2E) {
      const seedCats = buildSeedCategoryList();
      await page.route('**/api/v1/shop*', async (route) => {
        const url = new URL(route.request().url());
        if (
          route.request().method() !== 'GET' ||
          (url.pathname !== '/api/v1/shop' && url.pathname !== '/api/v1/shops')
        ) {
          return route.fallback();
        }
        if (url.searchParams.get('mallId') !== 'mall-ambience-ggn') {
          return route.fallback();
        }

        const splitParam = (keys: string[]) =>
          keys
            .flatMap((k) => url.searchParams.getAll(k))
            .flatMap((v) => v.split(','))
            .map((v) => v.trim())
            .filter((v) => v.length > 0 && v.toUpperCase() !== 'ALL');

        const floorTerms = splitParam(['floor', 'floorNo']).map(normalizeFloorCode);
        const categoryTerms = splitParam(['category', 'shopType']);
        const audienceTerms = splitParam(['audience'])
          .map((a) => a.toUpperCase())
          .filter((a): a is AudienceCode => (AUDIENCE_CODES as readonly string[]).includes(a));

        const expanded = expandCategoryFilterSet(seedCats, categoryTerms);
        const expandedIds = new Set(expanded.categoryIds);
        const expandedSlugs = new Set(expanded.categorySlugs);
        const expandedNames = new Set(expanded.categoryNames.map((n) => n.toLowerCase()));

        const matchesCategory = (o: ShopOfferingDTO) =>
          expandedIds.has(String(o.categoryId)) ||
          expandedSlugs.has(normalizeSlug(o.categorySlug || '')) ||
          expandedNames.has((o.categoryName || '').toLowerCase());
        const matchesAudience = (o: ShopOfferingDTO) =>
          (o.audiences || []).some((a) => audienceTerms.includes(a));

        const list = AMBIENCE_DIRECTORY_FIXTURE.filter((shop) => {
          if (floorTerms.length > 0) {
            const floors = (shop.floorCodes || [shop.floorNo]).map(normalizeFloorCode);
            if (!floorTerms.some((f) => floors.includes(f))) return false;
          }
          const offerings = shop.offerings || [];
          if (categoryTerms.length > 0 && audienceTerms.length > 0) {
            return offerings.some((o) => matchesCategory(o) && matchesAudience(o));
          }
          if (categoryTerms.length > 0) {
            return offerings.some(matchesCategory);
          }
          if (audienceTerms.length > 0) {
            return offerings.some(matchesAudience);
          }
          return true;
        });

        return route.fulfill({
          json: paginateArray(list, {
            page: Number(url.searchParams.get('page')) || 1,
            limit: Number(url.searchParams.get('limit')) || 12,
          }),
        });
      });
    }
  });

  test('E2E-P11: expands parent Footwear category, intersects with L3 floor, and resets cleanly', async ({
    page,
  }) => {
    const ambienceMallId = await resolveMallIdForE2E(
      page,
      'mall-ambience-ggn',
      'Ambience Mall',
      'Gurugram',
    );
    await page.goto(`/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall`);

    // Select Footwear (Shoes) with ALL floors -> expands to Footwear & Sports shoes (Nike, Adidas, Bata, Zara)
    await page.locator('.category-filter button.filter-btn').click();
    await page.locator('[data-category-slug="footwear"]').click();
    await expect(page).toHaveURL(/category=footwear/);

    const grid = page.locator('.shop-grid');
    await expect(grid).toContainText('Nike');
    await expect(grid).toContainText('Adidas');
    await expect(grid).toContainText('Bata');
    await expect(grid).toContainText('Zara');
    await expect(grid).not.toContainText('Croma');
    await expect(grid).not.toContainText('KFC');

    // Combine Footwear + Floor L3 -> returns Adidas only (Croma and KFC excluded)
    await page.locator('.floor-tabs .floor-pill[data-floor-code="L3"]').click();
    await expect(page).toHaveURL(/floor=L3/);
    await expect(grid).toContainText('Adidas');
    await expect(grid).not.toContainText('Nike');
    await expect(grid).not.toContainText('Bata');
    await expect(grid).not.toContainText('Zara');
    await expect(grid).not.toContainText('Croma');
    await expect(grid).not.toContainText('KFC');

    // Clear both filters -> restores Croma & KFC alongside footwear stores
    await page.locator('button', { hasText: 'Reset Filters' }).click();
    await expect(page).not.toHaveURL(/floor=L3/);
    await expect(page).not.toHaveURL(/category=footwear/);
    await expect(grid).toContainText('Croma');
    await expect(grid).toContainText('KFC');
  });

  test('E2E-P12: enforces $elemMatch per-offering audience rule (excludes adult shoes + kids clothing Zara) and combines multi-category OR on reload', async ({
    page,
  }) => {
    const ambienceMallId = await resolveMallIdForE2E(
      page,
      'mall-ambience-ggn',
      'Ambience Mall',
      'Gurugram',
    );
    await page.goto(`/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall`);

    // Select Footwear (Shoes) + Kids audience -> returns ONLY Nike & Bata; excludes Zara (adult shoes + kids clothes only) and Adidas
    await page.locator('.category-filter button.filter-btn').click();
    await page.locator('[data-category-slug="footwear"]').click();
    await page.locator('.audience-tabs button[data-audience-code="KIDS"]').click();

    await expect(page).toHaveURL(/category=footwear/);
    await expect(page).toHaveURL(/audience=KIDS/);

    const grid = page.locator('.shop-grid');
    await expect(grid).toContainText('Nike');
    await expect(grid).toContainText('Bata');
    await expect(grid).not.toContainText('Adidas');
    await expect(grid).not.toContainText('Zara');
    await expect(grid).not.toContainText('Croma');

    // Add Clothing category -> OR within categories (Footwear OR Clothing) AND Kids -> Zara now matches on Clothing · Kids
    await page.locator('.category-filter button.filter-btn').click();
    await page.locator('[data-category-slug="clothing"]').click();
    await expect(page).toHaveURL(/category=clothing/);

    await expect(grid).toContainText('Nike');
    await expect(grid).toContainText('Bata');
    await expect(grid).toContainText('Zara');
    await expect(grid).not.toContainText('Adidas');

    // Reload preserves multi-category + audience query parameters and active UI state
    await page.reload();
    await expect(page.locator('.audience-tabs button[data-audience-code="KIDS"]')).toHaveClass(/active/);
    await expect(page.locator('.active-filter-chips')).toContainText('Footwear');
    await expect(page.locator('.active-filter-chips')).toContainText('Clothing');
    await expect(grid).toContainText('Zara');
    await expect(grid).not.toContainText('Adidas');
  });
});
