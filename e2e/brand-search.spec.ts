import { expect, test } from '@playwright/test';
import { CityBrandBranchesResponseDTO } from '@mallcity/shared';
import { FIXTURE_CITIES } from './fixtures/catalog-fixtures';
import { attachApiFixturesIfOffline, IS_LIVE_E2E } from './fixtures/mock-api';

const ZARA_GURUGRAM_RESPONSE: CityBrandBranchesResponseDTO = {
  city: FIXTURE_CITIES[0],
  brand: {
    id: 'brand-zara',
    name: 'Zara',
    slug: 'zara',
    aliases: ['ZARA'],
    description: 'Contemporary clothing, footwear, and accessories.',
    website: 'https://www.zara.com',
    logo: 'assets/images/b2.jpg',
    isActive: true,
  },
  branches: [
    {
      shop: {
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
        description: 'Adult footwear and family clothing.',
        shopImg: 'assets/images/m4.jpg',
        contactNumber: '0124-4002204',
        status: 'ACTIVE',
      },
      mall: {
        id: 'mall-ambience-ggn',
        name: 'Ambience Mall',
        slug: 'ambience-mall',
        address: 'NH 48, Ambience Island, Sector 24, 122002',
        directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=28.5048,77.0972',
        status: 'ACTIVE',
      },
    },
    {
      shop: {
        id: 'shop-zara-mgf',
        name: 'Zara',
        slug: 'zara',
        city: 'Gurugram',
        mallId: 'mall-mgf-ggn',
        mallName: 'MGF Metropolitan',
        shopNumber: 'G-14',
        floorNo: 'G',
        floorCodes: ['G'],
        shopType: 'Clothing',
        description: 'Contemporary clothing and accessories branch at MGF Metropolitan.',
        shopImg: 'assets/images/m4.jpg',
        contactNumber: '0124-4098814',
        status: 'ACTIVE',
      },
      mall: {
        id: 'mall-mgf-ggn',
        name: 'MGF Metropolitan',
        slug: 'mgf-metropolitan',
        address: 'MG Road, Sector 25, 122002',
        directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=28.4806,77.0799',
        status: 'ACTIVE',
      },
    },
  ],
};

test.describe('MC-040: City-Wide Brand Search & Branch Locator (E2E-P20)', () => {
  test('E2E-P20: lists both Gurugram Zara branches across two malls with units/contacts, excludes archived/other cities, and preserves URL across reload', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    if (!IS_LIVE_E2E) {
      await page.route('**/api/v1/cit*/**/brands/**/shops', async (route) => {
        const url = new URL(route.request().url());
        const parts = url.pathname.split('/');
        const brandIdx = parts.indexOf('brands');
        const cityIdOrSlug = brandIdx > 0 ? decodeURIComponent(parts[brandIdx - 1]).toLowerCase() : '';
        const brandSlug = brandIdx >= 0 ? decodeURIComponent(parts[brandIdx + 1]).toLowerCase() : '';

        if (brandSlug === 'zara' && (cityIdOrSlug === 'city-gurugram' || cityIdOrSlug === 'gurugram')) {
          return route.fulfill({ json: ZARA_GURUGRAM_RESPONSE });
        }

        if (brandSlug === 'zara' && (cityIdOrSlug === 'city-bengaluru' || cityIdOrSlug === 'bengaluru')) {
          return route.fulfill({
            json: {
              city: FIXTURE_CITIES[1],
              brand: ZARA_GURUGRAM_RESPONSE.brand,
              branches: [],
            },
          });
        }

        return route.fallback();
      });
    }

    // Navigate to Brands from top nav bar -> search Zara -> shows both Gurugram malls
    await page.goto('/');
    await page.locator('header nav a', { hasText: 'Brands' }).click();
    await expect(page).toHaveURL(/\/brands/);

    await page.locator('input[aria-label="Search brand name or alias"]').fill('Zara');
    await page.locator('button.brand-search-submit').click();

    await expect(page).toHaveURL(/\/brands\/zara/);
    await expect(page.locator('.branch-count-pill')).toContainText('2 branches found');

    const grid = page.locator('.branch-grid');
    await expect(grid).toContainText('Ambience Mall');
    await expect(grid).toContainText('Unit S-204');
    await expect(grid).toContainText('0124-4002204');
    await expect(grid).toContainText('MGF Metropolitan');
    await expect(grid).toContainText('Unit G-14');
    await expect(grid).toContainText('0124-4098814');
    await expect(grid).not.toContainText('Orion Mall');
    await expect(grid).not.toContainText('Archived');

    // Reloading keeps Zara Gurugram branches cleanly
    await page.reload();
    await expect(page.locator('.branch-count-pill')).toContainText('2 branches found');
    await expect(grid).toContainText('Ambience Mall');
    await expect(grid).toContainText('MGF Metropolitan');

    // Switching city to Bengaluru isolates branches cleanly (0 branches in Bengaluru vs 2 in Gurugram)
    await page.locator('mat-form-field', { has: page.locator('mat-select[aria-label="Choose city for brand search"]') }).click();
    await page.locator('mat-option', { hasText: /Bengaluru/i }).click();
    await expect(page).toHaveURL(/city=bengaluru/i);
    await expect(page.locator('.branch-count-pill')).toContainText('0 branches found');
  });
});
