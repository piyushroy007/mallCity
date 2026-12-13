// Homepage browser regression with isolated catalog fixtures. See doc/e2e.md.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.MALLCITY_URL || 'http://localhost:4200';
const city = [
  { name: 'Gurgaon', state: 'Haryana' },
  { name: 'Delhi', state: 'Delhi' },
];
const mall = ['North', 'South', 'East', 'Central'].map((name, i) => ({
  name,
  id: String(i + 1),
  city: city[Number(i === 3)].name,
  noOffloor: 3,
  mallImg: 'assets/images/m1.jpg',
}));
const shop = ['Nike', 'NIKE', 'Zara', 'Bata'].map((name, i) => ({
  name,
  mallId: mall[i].id,
  city: mall[i].city,
  floorNo: 'ground',
  shopType: 'Shoes',
  shopImg: 'assets/images/m1.jpg',
}));

async function run() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/api/**', (route) => {
      const url = new URL(route.request().url());
      const data = { city, mall, shop }[url.pathname.split('/').pop()] || [];
      return route.fulfill({
        json: data.filter((row) =>
          [...url.searchParams].every(([key, value]) => row[key] === value),
        ),
      });
    });
    const toggle = page.getByRole('button', { name: 'Dark mode' });
    const names = page.locator('#brands button');
    await page.goto(base);
    await names.filter({ hasText: 'Zara' }).waitFor();
    assert.equal(await names.count(), 2);
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const dark of [false, true]) {
        assert.equal(await toggle.getAttribute('aria-pressed'), String(dark));
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        const before = await page.evaluate(
          () => getComputedStyle(document.body).backgroundColor,
        );
        await toggle.click();
        assert.notEqual(
          await page.evaluate(
            () => getComputedStyle(document.body).backgroundColor,
          ),
          before,
        );
      }
    }
    await toggle.click();
    await page.reload();
    await names.filter({ hasText: 'Zara' }).waitFor();
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    await names.filter({ hasText: /nike/i }).click();
    const cards = page.locator('.results a');
    assert.equal(await cards.count(), 2);
    await cards.first().click();
    await page.waitForSelector('.shop-title');
    assert.deepEqual(await page.locator('.shop-title').allTextContents(), [
      'Nike',
    ]);
    await page.locator('.wordmark').click();
    await page.getByLabel('Choose city').selectOption('Delhi');
    await names.filter({ hasText: 'Bata' }).waitFor();
    assert.deepEqual(
      (await names.allTextContents()).map((x) => x.trim()),
      ['Bata'],
    );
    assert.deepEqual(errors, []);
    console.log(
      'Homepage theme, persistence, layout and city brand checks passed.',
    );
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
