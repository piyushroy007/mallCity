import { expect, Page, test } from '@playwright/test';
import { attachApiFixturesIfOffline, IS_LIVE_E2E } from './fixtures/mock-api';

async function readHeadSeoState(page: Page): Promise<{
  title: string;
  description: string;
  robots: string;
  canonical: string;
  jsonLd: Array<Record<string, unknown>>;
}> {
  const title = await page.title();
  const description =
    (await page.locator('head meta[name="description"]').getAttribute('content')) || '';
  const robots = (await page.locator('head meta[name="robots"]').getAttribute('content')) || '';
  const canonical =
    (await page.locator('head link[rel="canonical"]').getAttribute('href')) || '';
  const rawScripts = await page
    .locator('head script[type="application/ld+json"][data-mc-seo="true"]')
    .allTextContents();
  const jsonLd = rawScripts.map((text) => JSON.parse(text) as Record<string, unknown>);
  return { title, description, robots, canonical, jsonLd };
}

test.describe('MC-044 SEO, Canonical Paths, Breadcrumbs & JSON-LD (E2E-Q04)', () => {
  test('renders canonical city, mall, outlet, category, brand pages with breadcrumbs, JSON-LD, and alias redirects', async ({
    page,
  }) => {
    await attachApiFixturesIfOffline(page);

    // 1) Canonical City Malls page
    await page.goto('/gurugram/malls');
    await expect(page.getByRole('heading', { name: /Shopping Malls in Gurugram/i })).toBeVisible();
    await expect(page.locator('nav[aria-label="Breadcrumb"]')).toContainText('Home');
    await expect(page.locator('nav[aria-label="Breadcrumb"]')).toContainText('Malls');

    const citySeo = await readHeadSeoState(page);
    expect(citySeo.title).toContain('Malls in Gurugram');
    expect(citySeo.canonical).toMatch(/\/gurugram\/malls$/);
    expect(citySeo.robots).toBe('index, follow');
    expect(citySeo.jsonLd.some((b) => b['@type'] === 'BreadcrumbList')).toBe(true);

    // 2) Alias redirect: /gurgaon/ambience-mall -> /gurugram/ambience-mall
    await page.goto('/gurgaon/ambience-mall');
    await expect(page).toHaveURL(/\/gurugram\/ambience-mall$/);
    await expect(page.getByRole('heading', { name: 'Ambience Mall', exact: true })).toBeVisible();
    await expect(page.locator('nav[aria-label="Breadcrumb"]')).toContainText('Ambience Mall');

    const mallSeo = await readHeadSeoState(page);
    expect(mallSeo.title).toContain('Ambience Mall');
    expect(mallSeo.description).toContain('Ambience Mall');
    expect(mallSeo.canonical).toMatch(/\/gurugram\/ambience-mall$/);
    expect(mallSeo.robots).toBe('index, follow');

    const shoppingCenterLd = mallSeo.jsonLd.find((b) => b['@type'] === 'ShoppingCenter');
    expect(shoppingCenterLd).toBeTruthy();
    expect(shoppingCenterLd?.name).toBe('Ambience Mall');
    expect('aggregateRating' in (shoppingCenterLd ?? {})).toBe(false);
    expect('reviewCount' in (shoppingCenterLd ?? {})).toBe(false);

    // 3) Canonical Outlet page: /gurugram/ambience-mall/nike (+ alias test /gurgaon/ambience-mall/nike)
    await page.goto('/gurgaon/ambience-mall/nike');
    await expect(page).toHaveURL(/\/gurugram\/ambience-mall\/nike$/);
    await expect(page.getByRole('heading', { name: 'Nike', exact: true })).toBeVisible();
    await expect(page.locator('nav[aria-label="Breadcrumb"]')).toContainText('Nike');

    const shopSeo = await readHeadSeoState(page);
    expect(shopSeo.title).toContain('Nike at Ambience Mall');
    expect(shopSeo.canonical).toMatch(/\/gurugram\/ambience-mall\/nike$/);
    expect(shopSeo.robots).toBe('index, follow');
    const storeLd = shopSeo.jsonLd.find((b) => b['@type'] === 'Store');
    expect(storeLd).toBeTruthy();
    expect(storeLd?.name).toBe('Nike');
    expect('aggregateRating' in (storeLd ?? {})).toBe(false);

    // 4) City + Category and City + Brand canonical pages
    await page.goto('/gurugram/sports-shoes');
    await expect(page.getByRole('heading', { name: /Sports shoes in Gurugram/i })).toBeVisible();
    const catSeo = await readHeadSeoState(page);
    expect(catSeo.canonical).toMatch(/\/gurugram\/sports-shoes$/);
    expect(catSeo.robots).toBe('index, follow');

    await page.goto('/gurugram/brands/nike');
    await expect(page.getByRole('heading', { name: /Nike in Gurugram/i })).toBeVisible();
    const brandSeo = await readHeadSeoState(page);
    expect(brandSeo.canonical).toMatch(/\/gurugram\/brands\/nike$/);
    expect(brandSeo.robots).toBe('index, follow');

    // 5) Legacy alias redirects
    await page.goto('/core/mallslist');
    await expect(page).toHaveURL(/\/malls$/);
    await page.goto('/core/shopslist');
    await expect(page).toHaveURL(/\/shops$/);

    // 6) Query-filtered list sets noindex, follow; /search and /login set noindex, nofollow
    await page.goto('/malls?city=Gurugram&q=Ambience');
    await expect(page.locator('app-card').first()).toBeVisible();
    const filteredMallsSeo = await readHeadSeoState(page);
    expect(filteredMallsSeo.robots).toBe('noindex, follow');
    expect(filteredMallsSeo.canonical).toMatch(/\/gurugram\/malls$/);

    await page.goto('/search?q=shoes');
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );

    await page.goto('/login');
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );

    // 7) Unknown canonical entity sets clean Not Found & noindex
    await page.goto('/gurugram/nonexistent-mall-xyz');
    await expect(page.getByRole('heading', { name: /Not Found/i })).toBeVisible();
    await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );

    // 8) Live CI Express SSR, sitemap.xml, and robots.txt checks
    if (IS_LIVE_E2E) {
      const apiBase = 'http://localhost:5000';
      const robotsRes = await page.request.get(`${apiBase}/robots.txt`);
      expect(robotsRes.status()).toBe(200);
      expect(await robotsRes.text()).toContain('Sitemap:');

      const sitemapRes = await page.request.get(`${apiBase}/sitemap.xml`);
      expect(sitemapRes.status()).toBe(200);
      expect(await sitemapRes.text()).toContain('<urlset');
    }
  });
});
