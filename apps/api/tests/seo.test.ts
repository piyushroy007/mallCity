import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Types } from 'mongoose';
import {
  buildCityBrandCanonicalPath,
  buildCityCanonicalPath,
  buildCityCategoryCanonicalPath,
  buildMallCanonicalPath,
  buildShopCanonicalPath,
  CATALOG_STATUSES,
} from '@mallcity/shared';
import app from '../src/app';
import { BrandModel } from '../src/models/brand.model';
import { CategoryModel } from '../src/models/category.model';
import { CityModel } from '../src/models/city.model';
import { MallModel } from '../src/models/mall.model';
import { ShopModel } from '../src/models/shop.model';

function extractJsonLdBlocks(html: string): Array<Record<string, unknown>> {
  const matches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  return matches.map((m) => JSON.parse(m[1]) as Record<string, unknown>);
}

async function httpRequest(
  baseUrl: string,
  path: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const target = new URL(path, baseUrl);
    const req = http.request(
      target,
      {
        method: 'GET',
        headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

describe('MC-044 Canonical URLs, SSR HTML, JSON-LD, Robots & Dynamic Sitemap (Q04)', () => {
  it('builds deterministic canonical paths including duplicate city disambiguation', () => {
    const gurugram = { name: 'Gurugram', slug: 'gurugram', state: 'Haryana', countryCode: 'IN' };
    assert.equal(buildCityCanonicalPath(gurugram, false), '/gurugram/malls');
    assert.equal(
      buildCityCanonicalPath(
        { name: 'Aurangabad', slug: 'aurangabad', state: 'Maharashtra', countryCode: 'IN' },
        true,
      ),
      '/india/maharashtra/aurangabad',
    );
    assert.equal(buildMallCanonicalPath('gurugram', 'ambience-mall'), '/gurugram/ambience-mall');
    assert.equal(
      buildShopCanonicalPath('gurugram', 'ambience-mall', 'zara'),
      '/gurugram/ambience-mall/zara',
    );
    assert.equal(
      buildCityCategoryCanonicalPath('gurugram', 'sports-shoes'),
      '/gurugram/sports-shoes',
    );
    assert.equal(buildCityBrandCanonicalPath('gurugram', 'nike'), '/gurugram/brands/nike');
  });

  it('serves robots.txt, dynamic /sitemap.xml, 301 redirects, 410/404 lifecycle codes, and valid SSR HTML + JSON-LD', async (t) => {
    const gurgaonId = new Types.ObjectId();
    const blrId = new Types.ObjectId();
    const emptyCityId = new Types.ObjectId();
    const ambMallId = new Types.ObjectId();
    const archivedMallId = new Types.ObjectId();
    const draftMallId = new Types.ObjectId();
    const shoesCatId = new Types.ObjectId();
    const emptyCatId = new Types.ObjectId();
    const nikeBrandId = new Types.ObjectId();
    const unusedBrandId = new Types.ObjectId();

    const fakeCities = [
      new CityModel({
        _id: gurgaonId,
        name: 'Gurugram',
        slug: 'gurugram',
        aliases: ['Gurgaon', 'Gurugram'],
        cityCode: 101,
        state: 'Haryana',
        countryCode: 'IN',
        timezone: 'Asia/Kolkata',
        isActive: true,
      }),
      new CityModel({
        _id: blrId,
        name: 'Bengaluru',
        slug: 'bengaluru',
        aliases: ['Bangalore'],
        cityCode: 102,
        state: 'Karnataka',
        countryCode: 'IN',
        timezone: 'Asia/Kolkata',
        isActive: true,
      }),
      new CityModel({
        _id: emptyCityId,
        name: 'Pune',
        slug: 'pune',
        cityCode: 103,
        state: 'Maharashtra',
        countryCode: 'IN',
        isActive: true,
      }),
    ];

    const fakeMalls = [
      new MallModel({
        _id: ambMallId,
        name: 'Ambience Mall',
        slug: 'ambience-mall',
        cityId: gurgaonId,
        city: 'Gurugram',
        cityCode: 101,
        description: 'Landmark shopping destination on NH-48.',
        noOffloor: 5,
        address: 'NH-48, Ambience Island, Gurugram',
        addressDetails: { street: 'NH-48, Ambience Island', locality: 'DLF Phase 3', postalCode: '122002' },
        location: { type: 'Point', coordinates: [77.0972, 28.5048] },
        contact: { phone: '+91-124-4737000' },
        mallImg: 'assets/images/m2.jpg',
        status: CATALOG_STATUSES.ACTIVE,
        coverage: 'verified',
        openingHours: [
          { day: 'MON', isClosed: false, intervals: [{ open: '10:00', close: '22:00' }] },
          { day: 'TUE', isClosed: false, intervals: [{ open: '10:00', close: '22:00' }] },
        ],
      }),
      new MallModel({
        _id: archivedMallId,
        name: 'Old Legacy Plaza',
        slug: 'old-legacy-plaza',
        cityId: gurgaonId,
        city: 'Gurugram',
        cityCode: 101,
        description: 'Closed mall.',
        noOffloor: 2,
        address: 'MG Road',
        mallImg: 'assets/images/m1.jpg',
        status: CATALOG_STATUSES.ARCHIVED,
      }),
      new MallModel({
        _id: draftMallId,
        name: 'Draft Mall',
        slug: 'draft-mall',
        cityId: gurgaonId,
        city: 'Gurugram',
        cityCode: 101,
        description: 'Unpublished draft mall.',
        noOffloor: 3,
        address: 'Sohna Road',
        mallImg: 'assets/images/m3.jpg',
        status: CATALOG_STATUSES.DRAFT,
      }),
    ];

    const fakeShops = [
      new ShopModel({
        _id: new Types.ObjectId(),
        name: 'Nike',
        slug: 'nike',
        city: 'Gurugram',
        mallId: ambMallId,
        mallName: 'Ambience Mall',
        brandId: nikeBrandId,
        floorNo: 'G',
        floorCodes: ['G'],
        description: 'Official Nike performance footwear flagship.',
        shopType: 'Sports shoes',
        offerings: [{ categoryId: shoesCatId, categorySlug: 'sports-shoes', audiences: ['MEN', 'WOMEN'] }],
        shopImg: 'assets/images/m1.jpg',
        contact: { phone: '+91-124-4001122' },
        status: CATALOG_STATUSES.ACTIVE,
      }),
      new ShopModel({
        _id: new Types.ObjectId(),
        name: 'Cafe Delhi Heights',
        slug: 'cafe-delhi-heights',
        city: 'Gurugram',
        mallId: ambMallId,
        mallName: 'Ambience Mall',
        floorNo: '3',
        floorCodes: ['3'],
        description: 'All-day dining restaurant and cafe.',
        shopType: 'Restaurant',
        cuisineIds: ['north-indian', 'continental'],
        shopImg: 'assets/images/m1.jpg',
        status: CATALOG_STATUSES.ACTIVE,
      }),
      new ShopModel({
        _id: new Types.ObjectId(),
        name: 'Draft Boutique',
        slug: 'draft-boutique',
        city: 'Gurugram',
        mallId: ambMallId,
        mallName: 'Ambience Mall',
        floorNo: '2',
        floorCodes: ['2'],
        description: 'Draft boutique.',
        shopType: 'Fashion',
        shopImg: 'assets/images/m1.jpg',
        status: CATALOG_STATUSES.DRAFT,
      }),
      new ShopModel({
        _id: new Types.ObjectId(),
        name: 'Closed Outlet',
        slug: 'closed-outlet',
        city: 'Gurugram',
        mallId: ambMallId,
        mallName: 'Ambience Mall',
        floorNo: '1',
        floorCodes: ['1'],
        description: 'Permanently closed.',
        shopType: 'Fashion',
        shopImg: 'assets/images/m1.jpg',
        status: CATALOG_STATUSES.PERMANENTLY_CLOSED,
      }),
    ];

    const fakeBrands = [
      new BrandModel({ _id: nikeBrandId, name: 'Nike', slug: 'nike', isActive: true }),
      new BrandModel({ _id: unusedBrandId, name: 'EmptyBrand', slug: 'empty-brand', isActive: true }),
    ];

    const fakeCategories = [
      new CategoryModel({ _id: shoesCatId, name: 'Sports shoes', slug: 'sports-shoes', isActive: true }),
      new CategoryModel({ _id: emptyCatId, name: 'Books', slug: 'books', isActive: true }),
    ];

    const origCityFind = CityModel.find;
    const origMallFind = MallModel.find;
    const origShopFind = ShopModel.find;
    const origBrandFind = BrandModel.find;
    const origCategoryFind = CategoryModel.find;

    const wrapFind = <T>(rows: T[]) => () => ({ sort: async () => rows });
    (CityModel as unknown as Record<string, unknown>).find = wrapFind(fakeCities);
    (MallModel as unknown as Record<string, unknown>).find = wrapFind(fakeMalls);
    (ShopModel as unknown as Record<string, unknown>).find = wrapFind(fakeShops);
    (BrandModel as unknown as Record<string, unknown>).find = wrapFind(fakeBrands);
    (CategoryModel as unknown as Record<string, unknown>).find = wrapFind(fakeCategories);

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    t.after(async () => {
      CityModel.find = origCityFind;
      MallModel.find = origMallFind;
      ShopModel.find = origShopFind;
      BrandModel.find = origBrandFind;
      CategoryModel.find = origCategoryFind;
      await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    });

    // 1. Default JSON health endpoint continues working
    const healthRes = await httpRequest(baseUrl, '/', { accept: 'application/json' });
    assert.equal(healthRes.status, 200);
    assert.match(healthRes.body, /"status":"online"/);

    // 2. Robots.txt
    const robotsRes = await httpRequest(baseUrl, '/robots.txt');
    assert.equal(robotsRes.status, 200);
    assert.match(String(robotsRes.headers['content-type']), /text\/plain/);
    assert.match(robotsRes.body, /Disallow:\s*\/admin/);
    assert.match(robotsRes.body, /Disallow:\s*\/search/);
    assert.match(robotsRes.body, new RegExp(`Sitemap:\\s*http://127\\.0\\.0\\.1:${addr.port}/sitemap\\.xml`));

    // 3. Initial sitemap.xml includes published entities and omits drafts/archived/empty pages
    const sitemapRes = await httpRequest(baseUrl, '/sitemap.xml');
    assert.equal(sitemapRes.status, 200);
    assert.match(String(sitemapRes.headers['content-type']), /application\/xml/);
    assert.match(sitemapRes.body, /\/gurugram\/malls<\/loc>/);
    assert.match(sitemapRes.body, /\/gurugram\/ambience-mall<\/loc>/);
    assert.match(sitemapRes.body, /\/gurugram\/ambience-mall\/nike<\/loc>/);
    assert.match(sitemapRes.body, /\/gurugram\/ambience-mall\/cafe-delhi-heights<\/loc>/);
    assert.match(sitemapRes.body, /\/gurugram\/sports-shoes<\/loc>/);
    assert.match(sitemapRes.body, /\/gurugram\/brands\/nike<\/loc>/);
    assert.doesNotMatch(sitemapRes.body, /old-legacy-plaza/);
    assert.doesNotMatch(sitemapRes.body, /draft-mall/);
    assert.doesNotMatch(sitemapRes.body, /draft-boutique/);
    assert.doesNotMatch(sitemapRes.body, /closed-outlet/);
    assert.doesNotMatch(sitemapRes.body, /\/gurugram\/books<\/loc>/);
    assert.doesNotMatch(sitemapRes.body, /empty-brand/);
    assert.doesNotMatch(sitemapRes.body, /\/pune\/malls<\/loc>/);

    // 4. Legacy & Alias 301 redirects
    for (const [aliasPath, expectedLocation] of [
      ['/gurgaon/malls', '/gurugram/malls'],
      ['/gurgaon/ambience-mall', '/gurugram/ambience-mall'],
      ['/gurgaon/ambience-mall/nike', '/gurugram/ambience-mall/nike'],
      ['/gurgaon/brands/nike', '/gurugram/brands/nike'],
      ['/core/mallslist', '/malls'],
      ['/core/shopslist', '/shops'],
      ['/auth', '/login'],
    ]) {
      const redirRes = await httpRequest(baseUrl, aliasPath, { accept: 'text/html' });
      assert.equal(redirRes.status, 301, `Expected 301 for ${aliasPath}`);
      assert.equal(redirRes.headers.location, expectedLocation);
    }

    // 5. SSR Mall HTML inspection (no JS execution required)
    const mallRes = await httpRequest(baseUrl, '/gurugram/ambience-mall', { accept: 'text/html' });
    assert.equal(mallRes.status, 200);
    assert.match(mallRes.body, /<title>Ambience Mall, Gurugram — Stores, Hours &amp; Directions \| MallCity<\/title>/);
    assert.match(mallRes.body, /<link rel="canonical" href="http:\/\/127\.0\.0\.1:\d+\/gurugram\/ambience-mall">/);
    assert.match(mallRes.body, /<meta name="robots" content="index, follow">/);
    assert.match(mallRes.body, /<nav aria-label="Breadcrumb">/);
    assert.match(mallRes.body, /<h1>Ambience Mall<\/h1>/);
    const mallLd = extractJsonLdBlocks(mallRes.body);
    assert.equal(mallLd.some((b) => b['@type'] === 'BreadcrumbList'), true);
    const shoppingCenterLd = mallLd.find((b) => b['@type'] === 'ShoppingCenter');
    assert.ok(shoppingCenterLd);
    assert.equal(shoppingCenterLd.name, 'Ambience Mall');
    assert.equal('aggregateRating' in shoppingCenterLd, false);

    // 6. SSR Outlet HTML: Retail (Store) vs Dining (Restaurant), no synthetic ratings
    const nikeRes = await httpRequest(baseUrl, '/gurugram/ambience-mall/nike', { accept: 'text/html' });
    assert.equal(nikeRes.status, 200);
    const nikeLd = extractJsonLdBlocks(nikeRes.body);
    const storeLd = nikeLd.find((b) => b['@type'] === 'Store');
    assert.ok(storeLd);
    assert.equal('aggregateRating' in storeLd, false);

    const cafeRes = await httpRequest(baseUrl, '/gurugram/ambience-mall/cafe-delhi-heights', {
      accept: 'text/html',
    });
    assert.equal(cafeRes.status, 200);
    const cafeLd = extractJsonLdBlocks(cafeRes.body);
    const restaurantLd = cafeLd.find((b) => b['@type'] === 'Restaurant');
    assert.ok(restaurantLd);
    assert.equal('aggregateRating' in restaurantLd, false);

    // 7. Query-filtered canonical routes get noindex, follow; /search and /admin get noindex, nofollow
    const filteredMallRes = await httpRequest(baseUrl, '/gurugram/ambience-mall?q=nike', {
      accept: 'text/html',
    });
    assert.equal(filteredMallRes.status, 200);
    assert.match(filteredMallRes.body, /<meta name="robots" content="noindex, follow">/);

    const searchRes = await httpRequest(baseUrl, '/search?q=shoes', { accept: 'text/html' });
    assert.equal(searchRes.status, 200);
    assert.match(searchRes.body, /<meta name="robots" content="noindex, nofollow">/);

    // 8. Lifecycle HTTP codes: 410 Gone for archived/closed, 404 Not Found for draft/missing
    const archivedMallRes = await httpRequest(baseUrl, '/gurugram/old-legacy-plaza', { accept: 'text/html' });
    assert.equal(archivedMallRes.status, 410);
    const closedShopRes = await httpRequest(baseUrl, '/gurugram/ambience-mall/closed-outlet', {
      accept: 'text/html',
    });
    assert.equal(closedShopRes.status, 410);
    const draftShopRes = await httpRequest(baseUrl, '/gurugram/ambience-mall/draft-boutique', {
      accept: 'text/html',
    });
    assert.equal(draftShopRes.status, 404);

    // 9. Archival immediately updates sitemap.xml and flips endpoint to 410 Gone
    fakeShops[0].status = CATALOG_STATUSES.ARCHIVED;
    const postArchiveSitemap = await httpRequest(baseUrl, '/sitemap.xml');
    assert.equal(postArchiveSitemap.status, 200);
    assert.doesNotMatch(postArchiveSitemap.body, /\/gurugram\/ambience-mall\/nike<\/loc>/);
    const archivedNikeRes = await httpRequest(baseUrl, '/gurugram/ambience-mall/nike', { accept: 'text/html' });
    assert.equal(archivedNikeRes.status, 410);
  });
});
