import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline, IS_LIVE_E2E } from './fixtures/mock-api';
import { FIXTURE_CITIES } from './fixtures/catalog-fixtures';

test.describe('MC-034: Home Discovery, Alias Autocomplete, Disambiguation & Recent History', () => {
  test('E2E-P03: resolves Gurgaon/Bangalore aliases via keyboard autocomplete and disambiguates duplicate city names', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    // Augment either real live cities or offline fixture cities with duplicate same-name cities
    await page.route('**/api/v1/city', async (route) => {
      let baseCities = FIXTURE_CITIES;
      if (IS_LIVE_E2E) {
        const response = await route.fetch();
        const payload = await response.json();
        if (Array.isArray(payload)) {
          baseCities = payload;
        }
      }

      const augmentedCities = [
        ...baseCities,
        {
          ...(IS_LIVE_E2E ? {} : { id: 'city-aurangabad-mh' }),
          name: 'Aurangabad',
          displayName: 'Aurangabad (Chhatrapati Sambhajinagar)',
          slug: 'aurangabad-mh',
          aliases: ['Aurangabad'],
          cityCode: 201,
          state: 'Maharashtra',
          countryCode: 'IN',
          isActive: true,
        },
        {
          ...(IS_LIVE_E2E ? {} : { id: 'city-aurangabad-br' }),
          name: 'Aurangabad',
          displayName: 'Aurangabad',
          slug: 'aurangabad-br',
          aliases: ['Aurangabad'],
          cityCode: 202,
          state: 'Bihar',
          countryCode: 'IN',
          isActive: true,
        },
      ];

      return route.fulfill({ json: augmentedCities });
    });

    await page.goto('/');
    const searchInput = page.locator('input[aria-label="Search by city, mall or brand"]');
    await expect(searchInput).toBeVisible();

    // Alias keyboard autocomplete: Bangalore -> Bengaluru (Orion Mall)
    await searchInput.fill('Bangalore');
    const bangaloreOption = page.locator('mat-option', { hasText: /Bengaluru \(Bangalore\)/i }).first();
    await expect(bangaloreOption).toBeVisible();
    await searchInput.press('ArrowDown');
    await searchInput.press('Enter');
    await expect(page.locator('#matches')).toContainText('Bengaluru (Bangalore)');
    await expect(page.locator('#matches')).toContainText('Orion Mall');

    // Alias keyboard autocomplete: Gurgaon -> Gurugram (Ambience Mall)
    await searchInput.fill('Gurgaon');
    const gurgaonOption = page.locator('mat-option', { hasText: /Gurugram \(Gurgaon\)/i }).first();
    await expect(gurgaonOption).toBeVisible();
    await searchInput.press('ArrowDown');
    await searchInput.press('Enter');
    await expect(page.locator('#matches')).toContainText('Gurugram (Gurgaon)');
    await expect(page.locator('#matches')).toContainText('Ambience Mall');

    // Duplicate city name submitted directly prompts state/country disambiguation
    await searchInput.fill('Aurangabad');
    await page.keyboard.press('Escape');
    await page.locator('form[role="search"] button[aria-label="Search"]').click();
    await expect(page.locator('#disambiguate-city')).toBeVisible();
    await expect(page.locator('#disambiguate-city')).toContainText('Maharashtra, IN');
    await expect(page.locator('#disambiguate-city')).toContainText('Bihar, IN');

    await page.locator('#disambiguate-city button', { hasText: 'Maharashtra, IN' }).click();
    await expect(page.locator('#disambiguate-city')).toBeHidden();
    await expect(page.locator('#matches')).toContainText('Aurangabad');
  });

  test('E2E-P23: supports popular city chips, records recent searches & visited malls across reload, and clears history', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);
    await page.goto('/');

    // Popular city chip switches city cleanly
    const bengaluruChip = page.locator('#popular-cities button', { hasText: /Bengaluru/i });
    await expect(bengaluruChip).toBeVisible();
    await bengaluruChip.click();
    await expect(page.locator('#matches')).toContainText('Orion Mall');

    const gurugramChip = page.locator('#popular-cities button', { hasText: /Gurugram/i });
    await gurugramChip.click();
    await expect(page.locator('#matches')).toContainText('Ambience Mall');

    // Search + visit a mall -> recorded cleanly in recent history
    await page.locator('.categories button', { hasText: 'Shoes' }).click();
    await expect(page.locator('#recent-history')).toContainText('Shoes');

    await page.locator('#matches a', { hasText: 'Ambience Mall' }).first().click();
    await expect(page).toHaveURL(/\/shops/);

    // Return home & reload -> persisted recent mall & search survive reload
    await page.goto('/');
    await expect(page.locator('#recent-history')).toBeVisible();
    await expect(page.locator('#recent-history')).toContainText('Ambience Mall');
    await expect(page.locator('#recent-history')).toContainText('Shoes');

    await page.reload();
    await expect(page.locator('#recent-history')).toContainText('Ambience Mall');
    await expect(page.locator('#recent-history')).toContainText('Shoes');

    // Clear history removes recent entries permanently across reload
    await page.locator('#recent-history button[aria-label="Clear history"]').click();
    await expect(page.locator('#recent-history')).toBeHidden();

    await page.reload();
    await expect(page.locator('#recent-history')).toBeHidden();
  });
});
