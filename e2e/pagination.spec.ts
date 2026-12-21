import { expect, test } from '@playwright/test';
import { attachApiFixturesIfOffline, IS_LIVE_E2E } from './fixtures/mock-api';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@mallcity.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@123456';

test.describe('MC-008 & MC-067: Server Pagination & Filter Page-Reset', () => {
  test('public /shops requests paginated server data, advances pages, and resets to page 1 on filter change', async ({
    page,
  }) => {
    const requestedShopQueries: string[] = [];
    await attachApiFixturesIfOffline(page);

    page.on('request', (req) => {
      if (req.url().includes('/api/v1/shop')) {
        requestedShopQueries.push(req.url());
      }
    });

    // Public listing with small server page limit=2 across the 4 active fixture outlets
    await page.goto('/shops?limit=2');
    await expect(page.getByText('Adidas').first()).toBeVisible();

    // First sorted page (Adidas, Garden Bistro) should omit Zara (page 2)
    await expect(page.getByText('Zara').first()).toBeHidden();
    await expect(page.locator('mat-paginator')).toContainText('1 – 2 of');

    // Advance to page 2 -> server returns page 2 slice (Nike & Zara in offline fixtures)
    await page.locator('mat-paginator button[aria-label="Next page"]').click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator('mat-paginator')).toContainText('3 – 4 of');
    if (IS_LIVE_E2E) {
      await expect(page.locator('.shop-card').first()).toBeVisible();
      await expect(page.locator('.shop-grid')).not.toContainText('Adidas');
    } else {
      await expect(page.getByText('Zara').first()).toBeVisible();
    }

    // Changing category filter while on page 2 MUST reset pagination back to page 1
    await page.locator('.category-filter button.filter-btn').click();
    await page.getByRole('menuitem', { name: 'Restaurant' }).click();
    await expect(page).toHaveURL(/page=1/);
    await expect(page).toHaveURL(/category=restaurant/i);
    await expect(page.getByText('Garden Bistro').first()).toBeVisible();

    // Confirm server pagination parameters were actually sent
    expect(requestedShopQueries.some((u) => u.includes('page=2') && u.includes('limit=2'))).toBe(true);
    expect(
      requestedShopQueries.some(
        (u) => u.toLowerCase().includes('category=restaurant') && u.includes('page=1'),
      ),
    ).toBe(true);
  });

  test('admin Stores table adopts server pagination and resets to page 1 on status/search filter change', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    await page.goto('/login');
    await page.locator('input[formcontrolname="email"]').fill(ADMIN_EMAIL);
    await page.locator('input[formcontrolname="password"]').fill(ADMIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/admin/);

    await page.getByRole('tab', { name: 'Stores' }).click();
    await expect(page.locator('app-store-admin-list')).toContainText('Existing Outlets');

    // Create 2 extra outlets so total >= 6 (triggers page 2 with pageSize 5)
    const runSuffix = Date.now().toString(36).slice(-4);
    const alphaName = `Page Anchor Alpha ${runSuffix}`;
    const omegaName = `Page Anchor Omega ${runSuffix}`;
    for (const extraName of [alphaName, omegaName]) {
      await page
        .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="city"]') })
        .click();
      await page.locator('mat-option', { hasText: /Gurugram/i }).first().click();

      await page
        .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="mallId"]') })
        .click();
      await page.locator('mat-option', { hasText: /Ambience Mall/i }).first().click();

      await page
        .locator('app-stores mat-form-field', { has: page.locator('mat-select[formcontrolname="floorCodes"]') })
        .click();
      await page.getByRole('option', { name: /L1/i }).first().click();
      await page.keyboard.press('Escape');

      await page.locator('app-stores input[formcontrolname="name"]').fill(extraName);

      await page.locator('app-stores .offering-row').first().locator('mat-form-field').first().click();
      await page.locator('mat-option', { hasText: 'Footwear' }).first().click();

      await page.locator('app-stores textarea[formcontrolname="description"]').fill(`${extraName} test outlet`);
      await page.locator('app-stores button[type="submit"]').click();
      await expect(page.locator('app-stores input[formcontrolname="name"]')).toHaveValue('');
      await page.locator('app-store-admin-list input.admin-search-input').fill(extraName);
      await expect(page.locator('app-store-admin-list')).toContainText(extraName);
    }

    await page.locator('app-store-admin-list input.admin-search-input').fill('');

    // Switch admin table page size to 5 -> 6+ outlets spans multiple pages
    const storePaginator = page.locator('app-store-admin-list mat-paginator');
    await storePaginator.locator('mat-select').click();
    await page.getByRole('option', { name: '5', exact: true }).click();
    await expect(storePaginator).toContainText('1 – 5 of');

    // Move to Page 2
    await storePaginator.locator('button[aria-label="Next page"]').click();
    await expect(storePaginator).toContainText('6 –');

    // Search filter while on Page 2 must reset paginator cleanly back to Page 1!
    await page.locator('app-store-admin-list input.admin-search-input').fill(alphaName);
    await expect(storePaginator).toContainText('1 – 1 of 1');
    await expect(page.locator('app-store-admin-list')).toContainText(alphaName);

    // Clear search and test status pill reset from Page 2
    await page.locator('app-store-admin-list input.admin-search-input').fill('');
    await expect(storePaginator).toContainText('1 – 5 of');
    await storePaginator.locator('button[aria-label="Next page"]').click();
    await expect(storePaginator).toContainText('6 –');
    await page.locator('app-store-admin-list .status-pill', { hasText: 'Active' }).click();
    await expect(storePaginator).toContainText('1 – 5 of');
  });
});
