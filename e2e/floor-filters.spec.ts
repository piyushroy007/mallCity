import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline, resolveMallIdForE2E } from './fixtures/mock-api';

test.describe('MC-037: Canonical Ordered Floor Filters & URL Sync (E2E-P10)', () => {
  test('renders ordered mall floors (LG..L11), filters multi-floor outlets exact match without L1/L11 confusion, and syncs URL', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);
    const ambienceMallId = await resolveMallIdForE2E(
      page,
      'mall-ambience-ggn',
      'Ambience Mall',
      'Gurugram',
    );

    // Override GET /api/v1/shop only to include multi-floor LG+L1 outlet and an L11 outlet inside Ambience Mall
    await page.route('**/api/v1/shop*', async (route) => {
      const url = new URL(route.request().url());
      if (route.request().method() !== 'GET' || (url.pathname !== '/api/v1/shop' && url.pathname !== '/api/v1/shops')) {
        return route.fallback();
      }

      const mallId = url.searchParams.get('mallId');
      if (mallId !== ambienceMallId) {
        return route.fallback();
      }

      const extraShops = [
        {
          id: 'shop-nike-ambience',
          name: 'Nike',
          slug: 'nike',
          city: 'Gurugram',
          mallId: ambienceMallId,
          mallName: 'Ambience Mall',
          shopNumber: 'F-124',
          floorNo: 'L1',
          floorCodes: ['L1'],
          shopType: 'Sports shoes',
          description: 'First floor flagship sportswear.',
          shopImg: 'assets/images/m1.jpg',
          status: 'ACTIVE',
        },
        {
          id: 'shop-decathlon-ambience',
          name: 'Decathlon',
          slug: 'decathlon',
          city: 'Gurugram',
          mallId: ambienceMallId,
          mallName: 'Ambience Mall',
          shopNumber: 'LG-10 / F-110',
          floorNo: 'LG',
          floorCodes: ['LG', 'L1'],
          shopType: 'Sports goods',
          description: 'Two-level sports store across LG and L1.',
          shopImg: 'assets/images/m2.jpg',
          status: 'ACTIVE',
        },
        {
          id: 'shop-sky-lounge-ambience',
          name: 'Sky Rooftop Lounge',
          slug: 'sky-rooftop-lounge',
          city: 'Gurugram',
          mallId: ambienceMallId,
          mallName: 'Ambience Mall',
          shopNumber: 'L11-01',
          floorNo: 'L11',
          floorCodes: ['L11'],
          shopType: 'Restaurant',
          description: 'Level 11 panoramic dining destination.',
          shopImg: 'assets/images/m3.jpg',
          status: 'ACTIVE',
        },
      ];

      const floorParam = (url.searchParams.get('floor') || '').toUpperCase();
      const filtered = floorParam
        ? extraShops.filter((s) => s.floorCodes.includes(floorParam))
        : extraShops;

      return route.fulfill({
        json: {
          items: filtered,
          meta: {
            page: 1,
            limit: 12,
            total: filtered.length,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        },
      });
    });

    await page.goto(`/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall`);

    // Ordered floor pills from Ambience Mall definition (ALL, LG, G, L1, L2, L3, L11)
    const floorCodes = await page
      .locator('.floor-tabs .floor-pill[data-floor-code]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-floor-code')));
    expect(floorCodes).toEqual(['LG', 'G', 'L1', 'L2', 'L3', 'L11']);

    // Select LG -> returns multi-floor Decathlon ONCE, omits L1 Nike & L11 Sky Lounge
    await page.locator('.floor-tabs .floor-pill[data-floor-code="LG"]').click();
    await expect(page).toHaveURL(/floor=LG/);
    await expect(page.locator('.shop-card', { hasText: 'Decathlon' })).toHaveCount(1);
    await expect(page.locator('.shop-card', { hasText: 'Nike' })).toHaveCount(0);
    await expect(page.locator('.shop-card', { hasText: 'Sky Rooftop Lounge' })).toHaveCount(0);

    // Select L1 -> returns multi-floor Decathlon ONCE AND L1 Nike; excludes L11
    await page.locator('.floor-tabs .floor-pill[data-floor-code="L1"]').click();
    await expect(page).toHaveURL(/floor=L1/);
    await expect(page.locator('.shop-card', { hasText: 'Decathlon' })).toHaveCount(1);
    await expect(page.locator('.shop-card', { hasText: 'Nike' })).toHaveCount(1);
    await expect(page.locator('.shop-card', { hasText: 'Sky Rooftop Lounge' })).toHaveCount(0);

    // Reload keeps L1 filter active
    await page.reload();
    await expect(page).toHaveURL(/floor=L1/);
    await expect(page.locator('.floor-tabs .floor-pill[data-floor-code="L1"]')).toHaveClass(/active/);
    await expect(page.locator('.shop-card', { hasText: 'Nike' })).toHaveCount(1);

    // Select L11 -> returns ONLY L11 Sky Rooftop Lounge (exact match, excludes L1 outlets)
    await page.locator('.floor-tabs .floor-pill[data-floor-code="L11"]').click();
    await expect(page).toHaveURL(/floor=L11/);
    await expect(page.locator('.shop-card', { hasText: 'Sky Rooftop Lounge' })).toHaveCount(1);
    await expect(page.locator('.shop-card', { hasText: 'Nike' })).toHaveCount(0);
    await expect(page.locator('.shop-card', { hasText: 'Decathlon' })).toHaveCount(0);

    // Clicking ALL restores all levels cleanly
    await page.locator('.floor-tabs').getByRole('button', { name: 'ALL', exact: true }).click();
    await expect(page).not.toHaveURL(/floor=/);
    await expect(page.locator('.shop-card')).toHaveCount(3);
  });
});
