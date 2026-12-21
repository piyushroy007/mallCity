import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline, IS_LIVE_E2E } from './fixtures/mock-api';

test.describe('MC-001: Separate NgRx Feature States in Browser', () => {
  test('keeps mall browsing and shop filtering functional even if city list fails independently', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await attachApiFixturesIfOffline(page);

    // Override city endpoint after fixture registration (Playwright executes LIFO)
    await page.route('**/api/v1/city*', (route) => {
      return route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Simulated city service outage' }),
      });
    });

    await page.goto('/malls?city=Gurugram');
    await expect(page.getByText('Ambience Mall').first()).toBeVisible();

    await page
      .locator('app-card', { hasText: 'Ambience Mall' })
      .first()
      .getByRole('button', { name: /explore stores/i })
      .click();
    await expect(page).toHaveURL(/\/shops/);
    await expect(page.getByText('Nike').first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('city selection, mall browsing, and shop floor filtering work end-to-end with isolated slices', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/');
    const citySelect = page.locator('select[aria-label="Choose city"]');
    await expect(citySelect).toBeVisible();
    await citySelect.selectOption('Bengaluru');
    await expect(page.getByText('Orion Mall').first()).toBeVisible();

    await page.goto('/malls?city=Gurugram');
    await expect(page.getByText('Ambience Mall').first()).toBeVisible();

    await page
      .locator('app-card', { hasText: 'Ambience Mall' })
      .first()
      .getByRole('button', { name: /explore stores/i })
      .click();
    await expect(page).toHaveURL(/\/shops/);
    await expect(page.getByText('Nike').first()).toBeVisible();

    // Verify floor filter pill toggles cleanly and ALL restores outlets
    await page.locator('.floor-tabs .floor-pill[data-floor-code="G"]').click();
    if (IS_LIVE_E2E) {
      await expect(page.locator('.shop-grid')).not.toContainText('Nike');
      await expect(page.locator('.shop-grid')).toContainText('Bata');
    } else {
      await expect(page.getByText('No stores found')).toBeVisible();
    }
    await page.locator('.floor-tabs').getByRole('button', { name: 'ALL', exact: true }).click();
    await expect(page.getByText('Nike').first()).toBeVisible();
  });
});
