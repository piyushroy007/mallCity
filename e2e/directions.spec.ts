import { expect, test } from '@playwright/test';
import { paginateArray, resolveMallDirectionsUrl } from '@mallcity/shared';
import { FIXTURE_MALLS, FIXTURE_SHOPS } from './fixtures/catalog-fixtures';
import { attachApiFixturesIfOffline, IS_LIVE_E2E, resolveMallIdForE2E } from './fixtures/mock-api';

const EXPECTED_COORDS_URL = 'https://www.google.com/maps/dir/?api=1&destination=28.5048,77.0972';

test.describe('MC-042: Verified Directions Actions Across Malls & Outlets (E2E-P18)', () => {
  test('E2E-P18: exposes identical reversed-GeoJSON directions links on mall and outlet views, verified address fallback, and disabled state without location/verification', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    if (!IS_LIVE_E2E) {
      const mallsWithDirections = [
        {
          ...FIXTURE_MALLS[0],
          location: { type: 'Point' as const, coordinates: [77.0972, 28.5048] as [number, number] },
          directionsUrl: EXPECTED_COORDS_URL,
          activeShopCount: 1,
        },
        {
          ...FIXTURE_MALLS[1],
          location: undefined,
          coverage: 'verified' as const,
          address: 'MG Road, Sector 25, 122002',
          activeShopCount: 1,
          directionsUrl: resolveMallDirectionsUrl({
            name: FIXTURE_MALLS[1].name,
            address: 'MG Road, Sector 25, 122002',
            city: 'Gurugram',
            coverage: 'verified',
          }),
        },
        {
          id: 'mall-unverified-coords',
          name: 'Draft Frontier Arcade',
          slug: 'draft-frontier-arcade',
          cityId: 'city-gurugram',
          city: 'Gurugram',
          cityCode: 101,
          description: 'Mall awaiting coordinate and address verification.',
          address: '',
          mallImg: 'assets/images/m1.jpg',
          noOffloor: 2,
          status: 'ACTIVE' as const,
          coverage: 'unknown' as const,
          activeShopCount: 0,
        },
      ];

      await page.route('**/api/v1/mall**', async (route) => {
        const url = new URL(route.request().url());
        if (route.request().method() !== 'GET') return route.fallback();

        const itemMatch = url.pathname.match(/^\/api\/v1\/malls?\/([^/]+)$/);
        if (itemMatch) {
          const id = decodeURIComponent(itemMatch[1]);
          const found = mallsWithDirections.find((m) => m.id === id || m.slug === id);
          if (!found) return route.fallback();
          return route.fulfill({ json: found });
        }

        if (url.pathname !== '/api/v1/mall' && url.pathname !== '/api/v1/malls') {
          return route.fallback();
        }
        return route.fulfill({
          json: paginateArray(mallsWithDirections, { page: 1, limit: 12 }),
        });
      });

      await page.route('**/api/v1/shop**', async (route) => {
        const url = new URL(route.request().url());
        if (route.request().method() !== 'GET') return route.fallback();

        const detailMatch = url.pathname.match(/^\/api\/v1\/shops?\/([^/]+)$/);
        if (detailMatch) {
          const id = decodeURIComponent(detailMatch[1]);
          if (id === 'shop-nike-ambience' || id === 'nike') {
            return route.fulfill({
              json: {
                shop: { ...FIXTURE_SHOPS[0], directionsUrl: EXPECTED_COORDS_URL },
                mall: mallsWithDirections[0],
                directionsUrl: EXPECTED_COORDS_URL,
              },
            });
          }
          return route.fallback();
        }

        if (url.pathname !== '/api/v1/shop' && url.pathname !== '/api/v1/shops') {
          return route.fallback();
        }
        if (url.searchParams.get('mallId') !== 'mall-ambience-ggn') {
          return route.fallback();
        }
        return route.fulfill({
          json: paginateArray([{ ...FIXTURE_SHOPS[0], directionsUrl: EXPECTED_COORDS_URL }], {
            page: 1,
            limit: 12,
          }),
        });
      });
    }

    // 1) /malls -> Ambience Mall card has reversed GeoJSON coordinate link
    await page.goto('/malls?city=Gurugram');
    const ambienceCard = page.locator('app-card', { hasText: 'Ambience Mall' }).first();
    const mallCardDir = ambienceCard.locator('a.directions-link-btn');
    await expect(mallCardDir).toHaveAttribute('href', EXPECTED_COORDS_URL);

    if (!IS_LIVE_E2E) {
      // Verified address fallback when coordinates are omitted
      const mgfCard = page.locator('app-card', { hasText: 'MGF Metropolitan' }).first();
      await expect(mgfCard.locator('a.directions-link-btn')).toHaveAttribute(
        'href',
        /https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=MGF/,
      );

      // Unverified mall without location disables directions cleanly
      const unverifiedCard = page.locator('app-card', { hasText: 'Draft Frontier Arcade' }).first();
      await expect(unverifiedCard.locator('button.directions-disabled-btn')).toBeDisabled();
    }

    // 2) /malls/ambience-mall overview -> exact same coordinate URL
    await page.goto('/malls/ambience-mall');
    await expect(page.locator('.hero-actions a.directions-link-btn')).toHaveAttribute(
      'href',
      EXPECTED_COORDS_URL,
    );

    // 3) /shops list card -> exact same coordinate URL
    const ambienceMallId = await resolveMallIdForE2E(
      page,
      'mall-ambience-ggn',
      'Ambience Mall',
      'Gurugram',
    );
    await page.goto(`/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall`);
    const nikeShopCard = page.locator('.shop-card', { hasText: 'Nike' }).first();
    await expect(nikeShopCard.locator('a.directions-link-btn')).toHaveAttribute(
      'href',
      EXPECTED_COORDS_URL,
    );

    // 4) /shops/:id detail page -> exact same coordinate URL
    await nikeShopCard.locator('a.details-btn').click();
    await expect(page.locator('.contact-actions a.directions-link-btn')).toHaveAttribute(
      'href',
      EXPECTED_COORDS_URL,
    );
  });
});
