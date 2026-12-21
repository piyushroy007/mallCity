import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline, IS_LIVE_E2E } from './fixtures/mock-api';

test.describe('MC-036: Dedicated Mall Overview Page & Mall-Scoped Outlets', () => {
  test('E2E-P08/P09: opens canonical /malls/:slugOrId showing address, ordered floor counts, and isolates Mall A branch from Mall B', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    // Navigate via /malls -> Overview CTA -> /malls/ambience-mall
    await page.goto('/malls?city=Gurugram');
    await expect(page.getByText('Ambience Mall').first()).toBeVisible();
    await page
      .locator('app-card', { hasText: 'Ambience Mall' })
      .first()
      .getByRole('button', { name: 'Overview' })
      .click();

    await expect(page).toHaveURL(/\/malls\/ambience-mall/);
    await expect(page.locator('h1')).toHaveText('Ambience Mall');
    await expect(page.locator('.mall-address')).toContainText('NH 48');
    await expect(page.locator('#mall-floors')).toBeVisible();

    // Verify ordered floor levels appear in order: LG, G, L1, L2, L3, L11
    const floorCodes = await page.locator('#mall-floors .floor-code').allTextContents();
    expect(floorCodes.map((c) => c.trim())).toEqual(['LG', 'G', 'L1', 'L2', 'L3', 'L11']);

    // Verify derived floor outlet counts (L1 and L3 show active outlet counts)
    const l1FloorCard = page
      .locator('#mall-floors .floor-card')
      .filter({ has: page.locator('.floor-code', { hasText: /^L1$/ }) });
    const l3FloorCard = page
      .locator('#mall-floors .floor-card')
      .filter({ has: page.locator('.floor-code', { hasText: /^L3$/ }) });
    if (IS_LIVE_E2E) {
      await expect(l1FloorCard).toContainText(/[1-9]\d*\s+outlet/);
      await expect(l3FloorCard).toContainText(/[1-9]\d*\s+outlet/);
    } else {
      await expect(l1FloorCard).toContainText('1 outlet');
      await expect(l3FloorCard).toContainText('1 outlet');
    }

    // E2E-P09: Directory inside Ambience Mall includes its outlets and excludes MGF's Zara branch contact
    await expect(page.locator('#mall-directory')).toContainText('Nike');
    await expect(page.locator('#mall-directory')).toContainText('0124-4001124');
    if (!IS_LIVE_E2E) {
      await expect(page.locator('#mall-directory')).not.toContainText('Zara');
    }
    await expect(page.locator('#mall-directory')).not.toContainText('0124-4098814');

    // Reloading shared /malls/ambience-mall preserves overview cleanly
    await page.reload();
    await expect(page.locator('h1')).toHaveText('Ambience Mall');
    await expect(page.locator('#mall-directory')).toContainText('Nike');

    // Clicking ordered floor L1 navigates into filtered stores for Ambience Mall
    await page
      .locator('#mall-floors .floor-card')
      .filter({ has: page.locator('.floor-code', { hasText: /^L1$/ }) })
      .click();
    await expect(page).toHaveURL(/\/shops\?.*floor=L1/);
    await expect(page.getByText('Nike').first()).toBeVisible();

    // Unknown/unpublished mall slug shows clean 404 Mall not found state
    await page.goto('/malls/nonexistent-mall-slug');
    await expect(page.getByRole('heading', { name: 'Mall not found' })).toBeVisible();
  });
});
