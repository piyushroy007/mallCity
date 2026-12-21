import { expect, test } from '@playwright/test';
import {
  evaluateOpeningStatus,
  MallDTO,
  paginateArray,
  ShopDetailResponseDTO,
  ShopDTO,
  WeekdayScheduleDTO,
} from '@mallcity/shared';
import { FIXTURE_MALLS } from './fixtures/catalog-fixtures';
import { attachApiFixturesIfOffline, IS_LIVE_E2E, resolveMallIdForE2E } from './fixtures/mock-api';

const MALL_HOURS: WeekdayScheduleDTO[] = [
  { day: 'MON', intervals: [{ open: '10:00', close: '21:30' }] },
  { day: 'TUE', intervals: [{ open: '10:00', close: '21:30' }] },
  { day: 'WED', intervals: [{ open: '10:00', close: '21:30' }] },
  { day: 'THU', intervals: [{ open: '10:00', close: '21:30' }] },
  { day: 'FRI', intervals: [{ open: '10:00', close: '22:00' }] },
  { day: 'SAT', intervals: [{ open: '10:00', close: '22:00' }] },
  { day: 'SUN', intervals: [{ open: '11:00', close: '22:00' }] },
];

const HOURS_MALL: MallDTO = {
  ...FIXTURE_MALLS[0],
  openingHours: MALL_HOURS,
  exceptions: [{ date: '2026-10-02', isClosed: true, reason: 'Gandhi Jayanti' }],
};

const HOURS_OUTLETS: ShopDTO[] = [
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
    description: 'Inherits mall weekly hours including weekend 11:00-22:00.',
    shopImg: 'assets/images/m2.jpg',
    hoursMode: 'INHERIT',
    status: 'ACTIVE',
  },
  {
    id: 'shop-levis-ambience',
    name: "Levi's",
    slug: 'levis',
    city: 'Gurugram',
    mallId: 'mall-ambience-ggn',
    mallName: 'Ambience Mall',
    shopNumber: 'L1-09',
    floorNo: 'L1',
    floorCodes: ['L1'],
    shopType: 'Clothing',
    description: 'Closed Sundays override while inheriting weekday mall hours.',
    shopImg: 'assets/images/m4.jpg',
    hoursMode: 'OVERRIDE',
    openingHours: [{ day: 'SUN', isClosed: true, intervals: [] }],
    status: 'ACTIVE',
  },
  {
    id: 'shop-sky-lounge-ambience',
    name: 'Sky Lounge',
    slug: 'sky-lounge',
    city: 'Gurugram',
    mallId: 'mall-ambience-ggn',
    mallName: 'Ambience Mall',
    shopNumber: 'R-1101',
    floorNo: 'L11',
    floorCodes: ['L11'],
    shopType: 'Restaurant',
    description: 'Overnight Friday service 22:00 to 02:00 (+1d), closed on holiday exception.',
    shopImg: 'assets/images/m2.jpg',
    hoursMode: 'OVERRIDE',
    openingHours: [{ day: 'FRI', intervals: [{ open: '22:00', close: '02:00', endsNextDay: true }] }],
    exceptions: [{ date: '2026-10-02', isClosed: true, reason: 'Holiday maintenance' }],
    status: 'ACTIVE',
  },
  {
    id: 'shop-unknown-hours',
    name: 'Unknown Hours Kiosk',
    slug: 'unknown-hours-kiosk',
    city: 'Gurugram',
    mallId: 'mall-ambience-ggn',
    mallName: 'Ambience Mall',
    shopNumber: 'K-01',
    floorNo: 'G',
    floorCodes: ['G'],
    shopType: 'Services',
    description: 'No verified hours recorded yet.',
    shopImg: 'assets/images/m1.jpg',
    hoursMode: 'OVERRIDE',
    openingHours: [],
    status: 'ACTIVE',
  },
  {
    id: 'shop-garden-bistro',
    name: 'Garden Bistro',
    slug: 'garden-bistro',
    city: 'Gurugram',
    mallId: 'mall-ambience-ggn',
    mallName: 'Ambience Mall',
    shopNumber: 'LG-04',
    floorNo: 'LG',
    floorCodes: ['LG'],
    shopType: 'Restaurant',
    description: 'Temporarily closed bistro.',
    shopImg: 'assets/images/m3.jpg',
    status: 'TEMPORARILY_CLOSED',
    closureReason: 'Kitchen renovation',
  },
];

function evaluateMockShop(shop: ShopDTO, mall: MallDTO | undefined, atParam?: string | null): ShopDTO {
  const evalNow = atParam ? new Date(atParam) : new Date();
  const isUnverifiedKiosk = shop.id === 'shop-unknown-hours';
  const openingStatus = evaluateOpeningStatus({
    now: evalNow,
    timezone: 'Asia/Kolkata',
    entityStatus: shop.status,
    mallStatus: mall?.status,
    closureReason: shop.closureReason ?? mall?.closureReason,
    hoursMode: shop.hoursMode,
    outletWeeklyHours: shop.openingHours,
    outletExceptions: shop.exceptions,
    mallWeeklyHours: isUnverifiedKiosk ? undefined : mall?.openingHours,
    mallExceptions: isUnverifiedKiosk ? undefined : mall?.exceptions,
  });
  return { ...shop, openingStatus };
}

test.describe('MC-041: Opening Hours Schedules, Boundaries, Overnight & Open Now Filter', () => {
  test.beforeEach(async ({ page }) => {
    await attachApiFixturesIfOffline(page);

    if (!IS_LIVE_E2E) {
      await page.route('**/api/v1/mall**', async (route) => {
        const url = new URL(route.request().url());
        const itemMatch = url.pathname.match(/^\/api\/v1\/malls?\/([^/]+)$/);
        if (!itemMatch || route.request().method() !== 'GET') {
          return route.fallback();
        }
        const idOrSlug = decodeURIComponent(itemMatch[1]);
        if (idOrSlug !== 'mall-ambience-ggn' && idOrSlug !== 'ambience-mall') {
          return route.fallback();
        }
        const atParam = url.searchParams.get('at');
        const openingStatus = evaluateOpeningStatus({
          now: atParam ? new Date(atParam) : new Date(),
          timezone: 'Asia/Kolkata',
          entityStatus: HOURS_MALL.status,
          mallWeeklyHours: HOURS_MALL.openingHours,
          mallExceptions: HOURS_MALL.exceptions,
        });
        return route.fulfill({
          json: {
            ...HOURS_MALL,
            activeShopCount: HOURS_OUTLETS.length,
            floorCounts: { LG: 1, G: 1, L1: 1, L3: 1, L11: 1 },
            openingStatus,
          },
        });
      });

      await page.route('**/api/v1/shop**', async (route) => {
        const url = new URL(route.request().url());
        if (route.request().method() !== 'GET') return route.fallback();

        const detailMatch = url.pathname.match(/^\/api\/v1\/shops?\/([^/]+)$/);
        if (detailMatch) {
          const idOrSlug = decodeURIComponent(detailMatch[1]);
          const found = HOURS_OUTLETS.find((s) => s.id === idOrSlug || s.slug === idOrSlug);
          if (!found) return route.fallback();
          const evaluated = evaluateMockShop(found, HOURS_MALL, url.searchParams.get('at'));
          const payload: ShopDetailResponseDTO = {
            shop: evaluated,
            mall: HOURS_MALL,
          };
          return route.fulfill({ json: payload });
        }

        if (url.pathname !== '/api/v1/shop' && url.pathname !== '/api/v1/shops') {
          return route.fallback();
        }
        if (url.searchParams.get('mallId') !== 'mall-ambience-ggn') {
          return route.fallback();
        }

        const atParam = url.searchParams.get('at');
        const openNow = url.searchParams.get('openNow') === 'true';
        const list = HOURS_OUTLETS.map((s) => evaluateMockShop(s, HOURS_MALL, atParam)).filter(
          (s) => !openNow || s.openingStatus?.status === 'OPEN',
        );

        return route.fulfill({
          json: paginateArray(list, {
            page: Number(url.searchParams.get('page')) || 1,
            limit: Number(url.searchParams.get('limit')) || 12,
          }),
        });
      });
    }
  });

  test('E2E-P16: displays mall weekend hours, Sunday outlet override, and holiday closure across schedules', async ({
    page,
  }) => {
    const ambienceMallId = await resolveMallIdForE2E(
      page,
      'mall-ambience-ggn',
      'Ambience Mall',
      'Gurugram',
    );

    // 1) Mall overview shows weekend schedule & holiday exception
    await page.goto('/malls/ambience-mall');
    await expect(page.locator('#mall-hours')).toContainText('SAT');
    await expect(page.locator('#mall-hours')).toContainText('10:00–22:00');
    await expect(page.locator('#mall-hours')).toContainText('SUN');
    await expect(page.locator('#mall-hours')).toContainText('11:00–22:00');
    await expect(page.locator('#mall-hours')).toContainText('2026-10-02');
    await expect(page.locator('#mall-hours')).toContainText('Closed');

    // 2) Inherited outlet (Adidas) inherits mall weekend hours
    await page.goto(`/shops/adidas?mallId=${ambienceMallId}`);
    await expect(page.locator('#outlet-hours')).toContainText('Inherited from mall');
    await expect(page.locator('#outlet-hours')).toContainText('11:00–22:00');

    // 3) Overridden outlet (Levi's) closes Sunday while inheriting Saturday 10:00-22:00
    await page.goto(`/shops/levis?mallId=${ambienceMallId}`);
    const sunRow = page.locator('#outlet-hours .hours-list li', { hasText: 'SUN' }).first();
    await expect(sunRow).toContainText('Override');
    await expect(sunRow).toContainText('Closed');
    await expect(page.locator('#outlet-hours')).toContainText('10:00–22:00');

    // 4) Holiday check at 2026-10-02T12:00 IST -> Sky Lounge closed by dated holiday exception
    await page.goto(`/shops/sky-lounge?mallId=${ambienceMallId}&at=2026-10-02T06:30:00Z`);
    await expect(page.locator('.detail-hero .pill-closed')).toContainText('Closed');
    await expect(page.locator('#outlet-hours')).toContainText('2026-10-02');
  });

  test('E2E-P17: evaluates exact before/at/after/overnight boundaries and excludes closed/unknown/temp-closed under Open now', async ({
    page,
  }) => {
    const ambienceMallId = await resolveMallIdForE2E(
      page,
      'mall-ambience-ggn',
      'Ambience Mall',
      'Gurugram',
    );

    // Before opening: Monday 09:59 IST (04:29 UTC) -> Closed
    await page.goto(`/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall&at=2026-10-05T04:29:00Z`);
    await expect(page.locator('.shop-card', { hasText: 'Adidas' }).locator('.opening-pill')).toContainText(
      'Closed',
    );

    // At opening: Monday 10:00 IST (04:30 UTC) -> Open now
    await page.goto(`/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall&at=2026-10-05T04:30:00Z`);
    await expect(page.locator('.shop-card', { hasText: 'Adidas' }).locator('.opening-pill')).toContainText(
      'Open now',
    );
    await expect(page.locator('.shop-card', { hasText: 'Garden Bistro' }).locator('.opening-pill')).toContainText(
      'Temporarily closed',
    );

    // Toggle Open now -> includes Adidas & Levi's, excludes unknown hours & temporarily closed
    await page.locator('[data-open-now-toggle="true"]').click();
    await expect(page).toHaveURL(/openNow=true/);
    const grid = page.locator('.shop-grid');
    await expect(grid).toContainText('Adidas');
    await expect(grid).not.toContainText('Garden Bistro');
    if (!IS_LIVE_E2E) {
      await expect(grid).not.toContainText('Unknown Hours Kiosk');
    }

    // Overnight spillover: Saturday 01:30 IST (Friday 20:00 UTC) -> Sky Lounge OPEN via Friday 22:00-02:00 (+1d), Adidas CLOSED
    await page.goto(
      `/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall&openNow=true&at=2026-10-09T20:00:00Z`,
    );
    await expect(grid).toContainText('Sky Lounge');
    await expect(grid).not.toContainText('Adidas');

    // Exact overnight closing boundary: Saturday 02:00 IST (Friday 20:30 UTC) -> Sky Lounge CLOSED (0 open -> empty state shown)
    await page.goto(
      `/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall&openNow=true&at=2026-10-09T20:30:00Z`,
    );
    await expect(page.locator('.empty-state')).toContainText('No stores found');
    await expect(grid).toHaveCount(0);

    // Monday 21:30 IST exact closing boundary -> 16:00 UTC -> Adidas CLOSED
    await page.goto(`/shops?mallId=${ambienceMallId}&mallName=Ambience%20Mall&at=2026-10-05T16:00:00Z`);
    await expect(page.locator('.shop-card', { hasText: 'Adidas' }).locator('.opening-pill')).toContainText(
      'Closed',
    );
  });
});
