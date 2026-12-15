import httpStatus from 'http-status';
import {
  BrandDTO,
  BreadcrumbItemDTO,
  buildBreadcrumbJsonLd,
  buildCityBrandCanonicalPath,
  buildCityCanonicalPath,
  buildCityCategoryCanonicalPath,
  buildCityRegionCanonicalPath,
  buildCountrySlug,
  buildMallCanonicalPath,
  buildOutletJsonLd,
  buildShopCanonicalPath,
  buildShoppingCenterJsonLd,
  buildXmlSitemap,
  CATALOG_STATUSES,
  CatalogStatus,
  CategoryDTO,
  CityDTO,
  evaluateOpeningStatus,
  expandCategoryFilterSet,
  formatAddressSummary,
  formatOpeningStatusLabel,
  MallDTO,
  normalizeCityText,
  normalizeOrigin,
  normalizeSlug,
  PUBLIC_VISIBLE_STATUSES,
  resolveMallDirectionsUrl,
  ShopDTO,
  toAbsoluteUrl,
} from '@mallcity/shared';
import { BrandModel } from '../models/brand.model';
import { CategoryModel } from '../models/category.model';
import { CityModel } from '../models/city.model';
import { MallModel } from '../models/mall.model';
import { ShopModel } from '../models/shop.model';

export interface SeoResolutionResult {
  kind: 'html' | 'redirect' | 'pass';
  statusCode: number;
  html?: string;
  redirectLocation?: string;
}

interface CatalogSnapshot {
  cities: CityDTO[];
  malls: MallDTO[];
  shops: ShopDTO[];
  brands: BrandDTO[];
  categories: CategoryDTO[];
  duplicateCityNames: Set<string>;
}

const PUBLIC_STATUS_SET = new Set<string>(PUBLIC_VISIBLE_STATUSES);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(payload: Record<string, unknown>): string {
  return JSON.stringify(payload).replace(/</g, '\\u003c');
}

function isPublicStatus(status?: CatalogStatus | string): boolean {
  return !status || PUBLIC_STATUS_SET.has(status);
}

function isGoneStatus(status?: CatalogStatus | string): boolean {
  return status === CATALOG_STATUSES.ARCHIVED || status === CATALOG_STATUSES.PERMANENTLY_CLOSED;
}

function slugMatchesTerm(candidates: Array<string | undefined>, targetSlug: string): boolean {
  const cleanTargetSlug = normalizeSlug(targetSlug);
  const cleanTargetText = normalizeCityText(targetSlug.replace(/-/g, ' '));
  return candidates.some((candidate) => {
    if (typeof candidate !== 'string' || !candidate.trim()) return false;
    return (
      normalizeSlug(candidate) === cleanTargetSlug ||
      normalizeCityText(candidate) === cleanTargetText
    );
  });
}

function resolveCitySlug(city: CityDTO): string {
  return city.slug || normalizeSlug(city.name);
}

function resolveMallSlug(mall: MallDTO): string {
  return mall.slug || normalizeSlug(mall.name);
}

function resolveShopSlug(shop: ShopDTO): string {
  return shop.slug || normalizeSlug(shop.name);
}

function computeDuplicateCityNames(cities: CityDTO[]): Set<string> {
  const counts = new Map<string, number>();
  for (const city of cities) {
    const key = normalizeCityText(city.name);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const duplicates = new Set<string>();
  for (const [key, count] of counts.entries()) {
    if (count > 1) duplicates.add(key);
  }
  return duplicates;
}

function getCityCanonicalPath(city: CityDTO, duplicates: Set<string>): string {
  const isDup = duplicates.has(normalizeCityText(city.name));
  return buildCityCanonicalPath(city, isDup);
}

function matchesCityForMall(mall: MallDTO, city: CityDTO): boolean {
  if (mall.cityId && city.id && String(mall.cityId) === String(city.id)) return true;
  if (mall.cityCode !== undefined && mall.cityCode === city.cityCode) return true;
  return slugMatchesTerm([city.name, city.displayName, city.slug, ...(city.aliases ?? [])], mall.city);
}

function matchesCityForShop(shop: ShopDTO, city: CityDTO, mallById: Map<string, MallDTO>): boolean {
  if (shop.mallId) {
    const parentMall = mallById.get(String(shop.mallId));
    if (parentMall) return matchesCityForMall(parentMall, city);
  }
  return slugMatchesTerm([city.name, city.displayName, city.slug, ...(city.aliases ?? [])], shop.city);
}

function shopBelongsToMall(shop: ShopDTO, mall: MallDTO): boolean {
  if (shop.mallId && mall.id) {
    return String(shop.mallId) === String(mall.id);
  }
  return normalizeCityText(shop.mallName) === normalizeCityText(mall.name);
}

function shopMatchesCategory(
  shop: ShopDTO,
  expanded: { categoryIds: string[]; categorySlugs: string[]; categoryNames: string[] },
): boolean {
  const idSet = new Set(expanded.categoryIds);
  const slugSet = new Set(expanded.categorySlugs.map(normalizeSlug));
  if (
    (shop.offerings ?? []).some(
      (o) => idSet.has(String(o.categoryId)) || (o.categorySlug && slugSet.has(normalizeSlug(o.categorySlug))),
    )
  ) {
    return true;
  }
  const shopTypeSlug = normalizeSlug(shop.shopType || '');
  return Boolean(shopTypeSlug && slugSet.has(shopTypeSlug));
}

async function loadCatalogSnapshot(): Promise<CatalogSnapshot> {
  const [cityDocs, mallDocs, shopDocs, brandDocs, categoryDocs] = await Promise.all([
    CityModel.find({ isActive: { $ne: false } }).sort({ name: 1, _id: 1 }),
    MallModel.find({}).sort({ name: 1, _id: 1 }),
    ShopModel.find({}).sort({ name: 1, _id: 1 }),
    BrandModel.find({ isActive: { $ne: false } }).sort({ name: 1, _id: 1 }),
    CategoryModel.find({ isActive: { $ne: false } }).sort({ name: 1, _id: 1 }),
  ]);

  const cities = cityDocs.map((d) => d.toJSON() as unknown as CityDTO);
  return {
    cities,
    malls: mallDocs.map((d) => d.toJSON() as unknown as MallDTO),
    shops: shopDocs.map((d) => d.toJSON() as unknown as ShopDTO),
    brands: brandDocs.map((d) => d.toJSON() as unknown as BrandDTO),
    categories: categoryDocs.map((d) => d.toJSON() as unknown as CategoryDTO),
    duplicateCityNames: computeDuplicateCityNames(cities),
  };
}

function renderHtmlDocument(options: {
  origin: string;
  canonicalPath: string;
  title: string;
  description: string;
  robots: string;
  ogType?: 'website' | 'place';
  breadcrumbs: BreadcrumbItemDTO[];
  h1: string;
  lead: string;
  bodyHtml: string;
  jsonLdBlocks?: Array<Record<string, unknown>>;
}): string {
  const origin = normalizeOrigin(options.origin);
  const canonicalUrl = toAbsoluteUrl(origin, options.canonicalPath);
  const robots = options.robots || 'index, follow';

  const breadcrumbHtml =
    options.breadcrumbs.length > 0
      ? `<nav aria-label="Breadcrumb"><ol>${options.breadcrumbs
          .map((item, idx) => {
            const isLast = idx === options.breadcrumbs.length - 1;
            const href = escapeHtml(item.path);
            const label = escapeHtml(item.name);
            return isLast
              ? `<li><span aria-current="page">${label}</span></li>`
              : `<li><a href="${href}">${label}</a></li>`;
          })
          .join('')}</ol></nav>`
      : '';

  const allJsonLd: Array<Record<string, unknown>> = [];
  if (options.breadcrumbs.length > 0) {
    allJsonLd.push(buildBreadcrumbJsonLd(origin, options.breadcrumbs));
  }
  if (options.jsonLdBlocks) {
    allJsonLd.push(...options.jsonLdBlocks);
  }

  const jsonLdScripts = allJsonLd
    .map((block) => `<script type="application/ld+json">${safeJsonLd(block)}</script>`)
    .join('\n  ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(options.title)}</title>
  <meta name="description" content="${escapeHtml(options.description)}">
  <meta name="robots" content="${escapeHtml(robots)}">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta property="og:site_name" content="MallCity">
  <meta property="og:type" content="${options.ogType || 'website'}">
  <meta property="og:title" content="${escapeHtml(options.title)}">
  <meta property="og:description" content="${escapeHtml(options.description)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${escapeHtml(options.title)}">
  <meta name="twitter:description" content="${escapeHtml(options.description)}">
  ${jsonLdScripts}
</head>
<body>
  <header>
    <a href="/">MallCity</a>
    <nav aria-label="Primary">
      <a href="/malls">Malls</a>
      <a href="/shops">Shops</a>
      <a href="/dining">Dining</a>
      <a href="/brands">Brands</a>
    </nav>
  </header>
  <main>
    ${breadcrumbHtml}
    <h1>${escapeHtml(options.h1)}</h1>
    <p>${escapeHtml(options.lead)}</p>
    ${options.bodyHtml}
  </main>
</body>
</html>
`;
}

function renderNotFoundOrGone(
  origin: string,
  path: string,
  statusCode: 404 | 410,
  entityLabel = 'Page',
  fallbackPath = '/malls',
): SeoResolutionResult {
  const isGone = statusCode === 410;
  const title = isGone ? `${entityLabel} Permanently Closed or Archived | MallCity` : `${entityLabel} Not Found | MallCity`;
  const lead = isGone
    ? `This ${entityLabel.toLowerCase()} has been permanently closed or archived and is no longer listed.`
    : `The requested ${entityLabel.toLowerCase()} could not be found in the verified MallCity directory.`;

  return {
    kind: 'html',
    statusCode,
    html: renderHtmlDocument({
      origin,
      canonicalPath: path,
      title,
      description: lead,
      robots: 'noindex, nofollow',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Malls', path: fallbackPath },
      ],
      h1: isGone ? `${entityLabel} Archived` : `${entityLabel} Not Found`,
      lead,
      bodyHtml: `<p><a href="${escapeHtml(fallbackPath)}">Browse active malls &amp; outlets</a></p>`,
    }),
  };
}

export function generateRobotsTxt(origin: string): string {
  const cleanOrigin = normalizeOrigin(origin);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /login',
    'Disallow: /auth',
    'Disallow: /api/',
    'Disallow: /search',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

export async function generateSitemapXml(origin: string): Promise<string> {
  const cleanOrigin = normalizeOrigin(origin);
  const snapshot = await loadCatalogSnapshot();
  const cityById = new Map(snapshot.cities.map((c) => [String(c.id), c]));
  const mallById = new Map(snapshot.malls.map((m) => [String(m.id), m]));

  const visibleMalls = snapshot.malls.filter((mall) => {
    if (!isPublicStatus(mall.status)) return false;
    return snapshot.cities.some((city) => matchesCityForMall(mall, city));
  });
  const visibleMallIds = new Set(visibleMalls.map((m) => String(m.id)));

  const visibleShops = snapshot.shops.filter((shop) => {
    if (!isPublicStatus(shop.status)) return false;
    if (shop.mallId && !visibleMallIds.has(String(shop.mallId))) return false;
    const parentMall = visibleMalls.find((m) => shopBelongsToMall(shop, m));
    if (!parentMall) return false;
    return snapshot.cities.some((city) => matchesCityForMall(parentMall, city));
  });

  const urls: string[] = [
    toAbsoluteUrl(cleanOrigin, '/'),
    toAbsoluteUrl(cleanOrigin, '/malls'),
    toAbsoluteUrl(cleanOrigin, '/shops'),
    toAbsoluteUrl(cleanOrigin, '/dining'),
    toAbsoluteUrl(cleanOrigin, '/brands'),
  ];

  // City hub pages + mall pages
  for (const city of snapshot.cities) {
    const cityMalls = visibleMalls.filter((m) => matchesCityForMall(m, city));
    const cityShops = visibleShops.filter((s) => matchesCityForShop(s, city, mallById));

    // Omit completely empty cities so no thin/empty directory pages get indexed
    if (cityMalls.length === 0 && cityShops.length === 0) {
      continue;
    }

    const citySlug = resolveCitySlug(city);
    urls.push(toAbsoluteUrl(cleanOrigin, getCityCanonicalPath(city, snapshot.duplicateCityNames)));

    for (const mall of cityMalls) {
      urls.push(toAbsoluteUrl(cleanOrigin, buildMallCanonicalPath(citySlug, resolveMallSlug(mall))));
    }

    for (const shop of cityShops) {
      const mall = visibleMalls.find((m) => shopBelongsToMall(shop, m));
      if (!mall) continue;
      urls.push(
        toAbsoluteUrl(
          cleanOrigin,
          buildShopCanonicalPath(citySlug, resolveMallSlug(mall), resolveShopSlug(shop)),
        ),
      );
    }

    // Only emit category pages with >= 1 publicly visible outlet in this city
    for (const category of snapshot.categories) {
      const expanded = expandCategoryFilterSet(snapshot.categories, [category.slug]);
      const hasMatch = cityShops.some((shop) => shopMatchesCategory(shop, expanded));
      if (hasMatch) {
        urls.push(toAbsoluteUrl(cleanOrigin, buildCityCategoryCanonicalPath(citySlug, category.slug)));
      }
    }

    // Only emit brand pages with >= 1 publicly visible outlet in this city
    for (const brand of snapshot.brands) {
      const hasMatch = cityShops.some((shop) => shop.brandId && String(shop.brandId) === String(brand.id));
      if (hasMatch) {
        urls.push(toAbsoluteUrl(cleanOrigin, buildCityBrandCanonicalPath(citySlug, brand.slug)));
      }
    }
  }

  // Keep lint happy if cityById not further referenced
  void cityById;

  return buildXmlSitemap(urls);
}

function findCityBySlugOrAlias(cities: CityDTO[], segment: string): CityDTO | undefined {
  return cities.find((city) =>
    slugMatchesTerm([city.slug, city.name, city.displayName, ...(city.aliases ?? [])], segment),
  );
}

function findMallInCity(malls: MallDTO[], city: CityDTO, segment: string): MallDTO | undefined {
  return malls.find(
    (mall) =>
      matchesCityForMall(mall, city) &&
      (String(mall.id) === segment || slugMatchesTerm([mall.slug, mall.name], segment)),
  );
}

function findShopInMall(shops: ShopDTO[], mall: MallDTO, segment: string): ShopDTO | undefined {
  return shops.find(
    (shop) =>
      shopBelongsToMall(shop, mall) &&
      (String(shop.id) === segment || slugMatchesTerm([shop.slug, shop.name], segment)),
  );
}

function renderCityMallsPage(
  origin: string,
  city: CityDTO,
  canonicalPath: string,
  malls: MallDTO[],
  hasQueryFilters: boolean,
): SeoResolutionResult {
  const cityLabel = city.displayName || city.name;
  const citySlug = resolveCitySlug(city);
  const itemsHtml =
    malls.length > 0
      ? `<ul>${malls
          .map((mall) => {
            const href = buildMallCanonicalPath(citySlug, resolveMallSlug(mall));
            const address = formatAddressSummary(mall.addressDetails, mall.address);
            return `<li><a href="${escapeHtml(href)}">${escapeHtml(mall.name)}</a>${address ? ` — ${escapeHtml(address)}` : ''}</li>`;
          })
          .join('')}</ul>`
      : `<p>No active malls are currently published in ${escapeHtml(cityLabel)}.</p>`;

  return {
    kind: 'html',
    statusCode: httpStatus.OK,
    html: renderHtmlDocument({
      origin,
      canonicalPath,
      title: `Malls in ${cityLabel}, ${city.state} | MallCity`,
      description: `Verified directory of ${malls.length} shopping malls, opening hours, and store directories in ${cityLabel}, ${city.state}.`,
      robots: hasQueryFilters || malls.length === 0 ? 'noindex, follow' : 'index, follow',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: `${cityLabel} Malls`, path: canonicalPath },
      ],
      h1: `Shopping Malls in ${cityLabel}`,
      lead: `${malls.length} verified shopping centers and malls in ${cityLabel}, ${city.state}.`,
      bodyHtml: itemsHtml,
    }),
  };
}

export async function resolveSeoRoute(options: {
  origin: string;
  pathname: string;
  hasQueryParams: boolean;
  prefersHtml: boolean;
}): Promise<SeoResolutionResult> {
  const cleanPath = options.pathname.replace(/\/+$/, '') || '/';
  const normalizedLower = cleanPath.toLowerCase();

  // Exact utility & legacy alias routes
  if (normalizedLower === '/core/mallslist') {
    return { kind: 'redirect', statusCode: httpStatus.MOVED_PERMANENTLY, redirectLocation: '/malls' };
  }
  if (normalizedLower === '/core/shopslist') {
    return { kind: 'redirect', statusCode: httpStatus.MOVED_PERMANENTLY, redirectLocation: '/shops' };
  }
  if (normalizedLower === '/auth') {
    return { kind: 'redirect', statusCode: httpStatus.MOVED_PERMANENTLY, redirectLocation: '/login' };
  }

  if (normalizedLower === '/search' || normalizedLower === '/login' || normalizedLower === '/admin' || normalizedLower.startsWith('/admin/')) {
    return {
      kind: 'html',
      statusCode: httpStatus.OK,
      html: renderHtmlDocument({
        origin: options.origin,
        canonicalPath: cleanPath,
        title: normalizedLower.startsWith('/search') ? 'Search Malls & Outlets | MallCity' : 'Account & Admin | MallCity',
        description: 'MallCity utility route excluded from search indexing.',
        robots: 'noindex, nofollow',
        breadcrumbs: [{ name: 'Home', path: '/' }],
        h1: normalizedLower.startsWith('/search') ? 'Search MallCity' : 'MallCity Portal',
        lead: 'Sign in or search malls, stores, and dining venues.',
        bodyHtml: '<p><a href="/malls">Browse public malls</a></p>',
      }),
    };
  }

  // Root `/` serves SSR HTML only when client prefers HTML; JSON clients keep health check
  if (cleanPath === '/') {
    if (!options.prefersHtml) {
      return { kind: 'pass', statusCode: httpStatus.OK };
    }
    const snapshot = await loadCatalogSnapshot();
    const activeCities = snapshot.cities;
    const cityLinks = activeCities
      .map((city) => {
        const href = getCityCanonicalPath(city, snapshot.duplicateCityNames);
        return `<li><a href="${escapeHtml(href)}">${escapeHtml(city.displayName || city.name)} Malls</a></li>`;
      })
      .join('');

    return {
      kind: 'html',
      statusCode: httpStatus.OK,
      html: renderHtmlDocument({
        origin: options.origin,
        canonicalPath: '/',
        title: 'MallCity — Verified Malls, Stores, Dining & Live Opening Hours',
        description:
          'Discover verified shopping malls, store directories, live opening hours, brands, and directions across Indian cities on MallCity.',
        robots: options.hasQueryParams ? 'noindex, follow' : 'index, follow',
        breadcrumbs: [],
        h1: 'Discover Verified Shopping Malls & Stores',
        lead: 'Browse verified malls, opening hours, brands, and indoor outlets across cities.',
        bodyHtml: cityLinks ? `<section><h2>Cities</h2><ul>${cityLinks}</ul></section>` : '<p>Explore <a href="/malls">Malls</a>.</p>',
      }),
    };
  }

  if (normalizedLower === '/malls' || normalizedLower === '/shops' || normalizedLower === '/dining' || normalizedLower === '/brands') {
    const snapshot = await loadCatalogSnapshot();
    const visibleMalls = snapshot.malls.filter((m) => isPublicStatus(m.status));
    const visibleMallIds = new Set(visibleMalls.map((m) => String(m.id)));
    const visibleShops = snapshot.shops.filter(
      (s) => isPublicStatus(s.status) && (!s.mallId || visibleMallIds.has(String(s.mallId))),
    );

    const headingMap: Record<string, string> = {
      '/malls': 'Verified Shopping Malls',
      '/shops': 'Verified Stores & Outlets',
      '/dining': 'Dining & Restaurants in Malls',
      '/brands': 'Retail Brands Directory',
    };
    const titleMap: Record<string, string> = {
      '/malls': 'All Verified Malls | MallCity',
      '/shops': 'All Verified Stores & Outlets | MallCity',
      '/dining': 'Dining & Restaurants Across Malls | MallCity',
      '/brands': 'Brands Directory | MallCity',
    };

    let listHtml = '';
    if (normalizedLower === '/malls') {
      listHtml = `<ul>${visibleMalls
        .slice(0, 50)
        .map((m) => {
          const city = snapshot.cities.find((c) => matchesCityForMall(m, c));
          const href = city ? buildMallCanonicalPath(resolveCitySlug(city), resolveMallSlug(m)) : '/malls';
          return `<li><a href="${escapeHtml(href)}">${escapeHtml(m.name)}</a> (${escapeHtml(m.city)})</li>`;
        })
        .join('')}</ul>`;
    } else if (normalizedLower === '/brands') {
      listHtml = `<ul>${snapshot.brands
        .slice(0, 50)
        .map((b) => `<li><a href="/brands/${escapeHtml(b.slug)}">${escapeHtml(b.name)}</a></li>`)
        .join('')}</ul>`;
    } else {
      listHtml = `<ul>${visibleShops
        .slice(0, 50)
        .map((s) => `<li>${escapeHtml(s.name)} — ${escapeHtml(s.mallName)} (${escapeHtml(s.city)})</li>`)
        .join('')}</ul>`;
    }

    return {
      kind: 'html',
      statusCode: httpStatus.OK,
      html: renderHtmlDocument({
        origin: options.origin,
        canonicalPath: normalizedLower,
        title: titleMap[normalizedLower],
        description: `Browse verified ${headingMap[normalizedLower].toLowerCase()} on MallCity.`,
        robots: options.hasQueryParams ? 'noindex, follow' : 'index, follow',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: headingMap[normalizedLower], path: normalizedLower },
        ],
        h1: headingMap[normalizedLower],
        lead: 'Verified directory data with real opening hours and floor locations.',
        bodyHtml: listHtml,
      }),
    };
  }

  const segments = cleanPath.split('/').filter(Boolean);
  const snapshot = await loadCatalogSnapshot();
  const mallById = new Map(snapshot.malls.map((m) => [String(m.id), m]));

  // /brands/:brandSlug legacy global route -> 200 if active brand exists
  if (segments.length === 2 && segments[0].toLowerCase() === 'brands') {
    const brand = snapshot.brands.find((b) =>
      slugMatchesTerm([b.slug, b.name, ...(b.aliases ?? [])], segments[1]),
    );
    if (!brand) {
      return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Brand', '/brands');
    }
    const canonical = `/brands/${brand.slug}`;
    if (cleanPath !== canonical) {
      return { kind: 'redirect', statusCode: httpStatus.MOVED_PERMANENTLY, redirectLocation: canonical };
    }
    return {
      kind: 'html',
      statusCode: httpStatus.OK,
      html: renderHtmlDocument({
        origin: options.origin,
        canonicalPath: canonical,
        title: `${brand.name} Outlets Across Cities | MallCity`,
        description: brand.description || `Explore verified ${brand.name} stores across shopping malls on MallCity.`,
        robots: options.hasQueryParams ? 'noindex, follow' : 'index, follow',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Brands', path: '/brands' },
          { name: brand.name, path: canonical },
        ],
        h1: brand.name,
        lead: brand.description || `Verified ${brand.name} store locations.`,
        bodyHtml: `<p><a href="/brands">All brands</a></p>`,
      }),
    };
  }

  // Single-segment city alias or canonical slug: e.g. /gurgaon or /gurugram -> 301 to /gurugram/malls
  if (segments.length === 1) {
    const city = findCityBySlugOrAlias(snapshot.cities, segments[0]);
    if (city) {
      return {
        kind: 'redirect',
        statusCode: httpStatus.MOVED_PERMANENTLY,
        redirectLocation: getCityCanonicalPath(city, snapshot.duplicateCityNames),
      };
    }
    if (!options.prefersHtml) {
      return { kind: 'pass', statusCode: httpStatus.NOT_FOUND };
    }
    return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Page', '/malls');
  }

  // Two-segment routes: /:citySlug/malls or /:citySlug/:mallOrCategorySlug
  if (segments.length === 2) {
    const [citySeg, secondSeg] = segments;
    const city = findCityBySlugOrAlias(snapshot.cities, citySeg);
    if (!city) {
      return renderNotFoundOrGone(options.origin, cleanPath, 404, 'City', '/malls');
    }

    const citySlug = resolveCitySlug(city);
    const cityCanonicalPath = getCityCanonicalPath(city, snapshot.duplicateCityNames);

    if (secondSeg.toLowerCase() === 'malls') {
      if (cleanPath !== cityCanonicalPath) {
        return {
          kind: 'redirect',
          statusCode: httpStatus.MOVED_PERMANENTLY,
          redirectLocation: cityCanonicalPath,
        };
      }
      const cityMalls = snapshot.malls.filter(
        (m) => matchesCityForMall(m, city) && isPublicStatus(m.status),
      );
      return renderCityMallsPage(options.origin, city, cityCanonicalPath, cityMalls, options.hasQueryParams);
    }

    // Check Mall first
    const mall = findMallInCity(snapshot.malls, city, secondSeg);
    if (mall) {
      if (isGoneStatus(mall.status)) {
        return renderNotFoundOrGone(options.origin, cleanPath, 410, 'Mall', cityCanonicalPath);
      }
      if (!isPublicStatus(mall.status)) {
        return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Mall', cityCanonicalPath);
      }

      const canonicalMallPath = buildMallCanonicalPath(citySlug, resolveMallSlug(mall));
      if (cleanPath !== canonicalMallPath) {
        return {
          kind: 'redirect',
          statusCode: httpStatus.MOVED_PERMANENTLY,
          redirectLocation: canonicalMallPath,
        };
      }

      const cityLabel = city.displayName || city.name;
      const mallShops = snapshot.shops.filter((s) => shopBelongsToMall(s, mall) && isPublicStatus(s.status));
      const address = formatAddressSummary(mall.addressDetails, mall.address);
      const statusEval = evaluateOpeningStatus({
        mallWeeklyHours: mall.openingHours,
        mallExceptions: mall.exceptions,
        entityStatus: mall.status,
        timezone: city.timezone,
      });
      const statusText = formatOpeningStatusLabel(statusEval);
      const canonicalUrl = toAbsoluteUrl(options.origin, canonicalMallPath);
      const directionsUrl = resolveMallDirectionsUrl(mall);
      const shoppingCenterJsonLd = buildShoppingCenterJsonLd(mall, canonicalUrl);

      const shopsHtml =
        mallShops.length > 0
          ? `<section><h2>Stores &amp; Dining (${mallShops.length})</h2><ul>${mallShops
              .map((shop) => {
                const href = buildShopCanonicalPath(citySlug, resolveMallSlug(mall), resolveShopSlug(shop));
                return `<li><a href="${escapeHtml(href)}">${escapeHtml(shop.name)}</a> — Floor ${escapeHtml(shop.floorNo)} · ${escapeHtml(shop.shopType)}</li>`;
              })
              .join('')}</ul></section>`
          : '<p>No verified outlets published for this mall yet.</p>';

      return {
        kind: 'html',
        statusCode: httpStatus.OK,
        html: renderHtmlDocument({
          origin: options.origin,
          canonicalPath: canonicalMallPath,
          title: `${mall.name}, ${cityLabel} — Stores, Hours & Directions | MallCity`,
          description: `${mall.name} in ${cityLabel}${address ? ` (${address})` : ''}. ${mallShops.length} verified stores, live hours (${statusText}), and directions.`,
          robots: options.hasQueryParams ? 'noindex, follow' : 'index, follow',
          ogType: 'place',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: `${cityLabel} Malls`, path: cityCanonicalPath },
            { name: mall.name, path: canonicalMallPath },
          ],
          h1: mall.name,
          lead: mall.description,
          bodyHtml: `<section>
            <p><strong>Address:</strong> ${escapeHtml(address || `${cityLabel}, ${city.state}`)}</p>
            <p><strong>Hours Status:</strong> ${escapeHtml(statusText)}</p>
            ${mall.contact?.phone ? `<p><strong>Phone:</strong> ${escapeHtml(mall.contact.phone)}</p>` : ''}
            ${directionsUrl ? `<p><a href="${escapeHtml(directionsUrl)}">Directions</a></p>` : ''}
          </section>${shopsHtml}`,
          jsonLdBlocks: [shoppingCenterJsonLd],
        }),
      };
    }

    // Otherwise check City Category page
    const category = snapshot.categories.find((cat) =>
      slugMatchesTerm([cat.slug, cat.name, ...(cat.aliases ?? [])], secondSeg),
    );
    if (category) {
      const canonicalCatPath = buildCityCategoryCanonicalPath(citySlug, category.slug);
      if (cleanPath !== canonicalCatPath) {
        return {
          kind: 'redirect',
          statusCode: httpStatus.MOVED_PERMANENTLY,
          redirectLocation: canonicalCatPath,
        };
      }

      const cityLabel = city.displayName || city.name;
      const expanded = expandCategoryFilterSet(snapshot.categories, [category.slug]);
      const visibleCityShops = snapshot.shops.filter((shop) => {
        if (!isPublicStatus(shop.status)) return false;
        const parentMall = snapshot.malls.find((m) => shopBelongsToMall(shop, m));
        if (!parentMall || !isPublicStatus(parentMall.status)) return false;
        return matchesCityForShop(shop, city, mallById) && shopMatchesCategory(shop, expanded);
      });

      const listHtml =
        visibleCityShops.length > 0
          ? `<ul>${visibleCityShops
              .map((shop) => {
                const parentMall = snapshot.malls.find((m) => shopBelongsToMall(shop, m));
                const href = parentMall
                  ? buildShopCanonicalPath(citySlug, resolveMallSlug(parentMall), resolveShopSlug(shop))
                  : '/shops';
                return `<li><a href="${escapeHtml(href)}">${escapeHtml(shop.name)}</a> at ${escapeHtml(shop.mallName)}</li>`;
              })
              .join('')}</ul>`
          : `<p>No verified ${escapeHtml(category.name)} stores are currently published in ${escapeHtml(cityLabel)}.</p>`;

      return {
        kind: 'html',
        statusCode: httpStatus.OK,
        html: renderHtmlDocument({
          origin: options.origin,
          canonicalPath: canonicalCatPath,
          title: `${category.name} Stores in ${cityLabel} | MallCity`,
          description: `Browse ${visibleCityShops.length} verified ${category.name} outlets in ${cityLabel} shopping malls.`,
          robots: options.hasQueryParams || visibleCityShops.length === 0 ? 'noindex, follow' : 'index, follow',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: `${cityLabel} Malls`, path: cityCanonicalPath },
            { name: category.name, path: canonicalCatPath },
          ],
          h1: `${category.name} in ${cityLabel}`,
          lead: `${visibleCityShops.length} verified ${category.name.toLowerCase()} outlets across malls in ${cityLabel}.`,
          bodyHtml: listHtml,
        }),
      };
    }

    return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Mall or Category', cityCanonicalPath);
  }

  // Three-segment routes:
  // 1) /:countrySlug/:stateSlug/:citySlug (disambiguated city path)
  // 2) /:citySlug/brands/:brandSlug
  // 3) /:citySlug/:mallSlug/:shopSlug
  if (segments.length === 3) {
    const [seg1, seg2, seg3] = segments;

    // 1) Region path /country/state/city
    const regionCity = snapshot.cities.find((c) => {
      const cCountry = buildCountrySlug(c.countryCode);
      const cState = normalizeSlug(c.state) || 'state';
      return (
        cCountry === normalizeSlug(seg1) &&
        cState === normalizeSlug(seg2) &&
        slugMatchesTerm([c.slug, c.name, c.displayName, ...(c.aliases ?? [])], seg3)
      );
    });
    if (regionCity) {
      const targetCanonical = getCityCanonicalPath(regionCity, snapshot.duplicateCityNames);
      if (cleanPath !== targetCanonical) {
        return {
          kind: 'redirect',
          statusCode: httpStatus.MOVED_PERMANENTLY,
          redirectLocation: targetCanonical,
        };
      }
      const cityMalls = snapshot.malls.filter(
        (m) => matchesCityForMall(m, regionCity) && isPublicStatus(m.status),
      );
      return renderCityMallsPage(options.origin, regionCity, targetCanonical, cityMalls, options.hasQueryParams);
    }

    // 2) /:citySlug/brands/:brandSlug
    const city = findCityBySlugOrAlias(snapshot.cities, seg1);
    if (!city) {
      return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Page', '/malls');
    }
    const citySlug = resolveCitySlug(city);
    const cityLabel = city.displayName || city.name;
    const cityCanonicalPath = getCityCanonicalPath(city, snapshot.duplicateCityNames);

    if (seg2.toLowerCase() === 'brands') {
      const brand = snapshot.brands.find((b) =>
        String(b.id) === seg3 || slugMatchesTerm([b.slug, b.name, ...(b.aliases ?? [])], seg3),
      );
      if (!brand) {
        return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Brand', cityCanonicalPath);
      }
      const canonicalBrandPath = buildCityBrandCanonicalPath(citySlug, brand.slug);
      if (cleanPath !== canonicalBrandPath) {
        return {
          kind: 'redirect',
          statusCode: httpStatus.MOVED_PERMANENTLY,
          redirectLocation: canonicalBrandPath,
        };
      }

      const branchShops = snapshot.shops.filter((shop) => {
        if (!isPublicStatus(shop.status)) return false;
        if (!shop.brandId || String(shop.brandId) !== String(brand.id)) return false;
        const parentMall = snapshot.malls.find((m) => shopBelongsToMall(shop, m));
        if (!parentMall || !isPublicStatus(parentMall.status)) return false;
        return matchesCityForShop(shop, city, mallById);
      });

      const listHtml =
        branchShops.length > 0
          ? `<ul>${branchShops
              .map((shop) => {
                const parentMall = snapshot.malls.find((m) => shopBelongsToMall(shop, m));
                const href = parentMall
                  ? buildShopCanonicalPath(citySlug, resolveMallSlug(parentMall), resolveShopSlug(shop))
                  : '/shops';
                return `<li><a href="${escapeHtml(href)}">${escapeHtml(shop.name)}</a> at ${escapeHtml(shop.mallName)} (Floor ${escapeHtml(shop.floorNo)})</li>`;
              })
              .join('')}</ul>`
          : `<p>No verified ${escapeHtml(brand.name)} branches found in ${escapeHtml(cityLabel)}.</p>`;

      return {
        kind: 'html',
        statusCode: httpStatus.OK,
        html: renderHtmlDocument({
          origin: options.origin,
          canonicalPath: canonicalBrandPath,
          title: `${brand.name} Stores in ${cityLabel} | MallCity`,
          description: `Find all ${branchShops.length} verified ${brand.name} mall outlets and opening hours in ${cityLabel}.`,
          robots: options.hasQueryParams || branchShops.length === 0 ? 'noindex, follow' : 'index, follow',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: `${cityLabel} Malls`, path: cityCanonicalPath },
            { name: brand.name, path: canonicalBrandPath },
          ],
          h1: `${brand.name} in ${cityLabel}`,
          lead: `${branchShops.length} verified ${brand.name} outlets in ${cityLabel}.`,
          bodyHtml: listHtml,
        }),
      };
    }

    // 3) /:citySlug/:mallSlug/:shopSlug
    const mall = findMallInCity(snapshot.malls, city, seg2);
    if (!mall) {
      return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Mall', cityCanonicalPath);
    }
    if (isGoneStatus(mall.status)) {
      return renderNotFoundOrGone(options.origin, cleanPath, 410, 'Mall', cityCanonicalPath);
    }
    if (!isPublicStatus(mall.status)) {
      return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Mall', cityCanonicalPath);
    }

    const mallCanonicalPath = buildMallCanonicalPath(citySlug, resolveMallSlug(mall));
    const shop = findShopInMall(snapshot.shops, mall, seg3);
    if (!shop) {
      return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Shop', mallCanonicalPath);
    }
    if (isGoneStatus(shop.status)) {
      return renderNotFoundOrGone(options.origin, cleanPath, 410, 'Shop', mallCanonicalPath);
    }
    if (!isPublicStatus(shop.status)) {
      return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Shop', mallCanonicalPath);
    }

    const canonicalShopPath = buildShopCanonicalPath(citySlug, resolveMallSlug(mall), resolveShopSlug(shop));
    if (cleanPath !== canonicalShopPath) {
      return {
        kind: 'redirect',
        statusCode: httpStatus.MOVED_PERMANENTLY,
        redirectLocation: canonicalShopPath,
      };
    }

    const brand = shop.brandId
      ? snapshot.brands.find((b) => String(b.id) === String(shop.brandId))
      : undefined;
    const statusEval = evaluateOpeningStatus({
      hoursMode: shop.hoursMode,
      outletWeeklyHours: shop.openingHours,
      outletExceptions: shop.exceptions,
      mallWeeklyHours: mall.openingHours,
      mallExceptions: mall.exceptions,
      entityStatus: shop.status,
      mallStatus: mall.status,
      timezone: city.timezone,
    });
    const statusText = formatOpeningStatusLabel(statusEval);
    const phone = (shop.contact?.phone || shop.contactNumber || '').trim();
    const canonicalUrl = toAbsoluteUrl(options.origin, canonicalShopPath);
    const outletJsonLd = buildOutletJsonLd(shop, mall, brand, canonicalUrl);
    const directionsUrl = resolveMallDirectionsUrl(mall);

    return {
      kind: 'html',
      statusCode: httpStatus.OK,
      html: renderHtmlDocument({
        origin: options.origin,
        canonicalPath: canonicalShopPath,
        title: `${shop.name} at ${mall.name}, ${cityLabel} | MallCity`,
        description: `${shop.name} (${shop.shopType}) on Floor ${shop.floorNo} at ${mall.name}, ${cityLabel}. ${statusText}.`,
        robots: options.hasQueryParams ? 'noindex, follow' : 'index, follow',
        ogType: 'place',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: `${cityLabel} Malls`, path: cityCanonicalPath },
          { name: mall.name, path: mallCanonicalPath },
          { name: shop.name, path: canonicalShopPath },
        ],
        h1: `${shop.name} — ${mall.name}`,
        lead: shop.description,
        bodyHtml: `<section>
          <p><strong>Mall:</strong> <a href="${escapeHtml(mallCanonicalPath)}">${escapeHtml(mall.name)}</a></p>
          <p><strong>Floor:</strong> ${escapeHtml(shop.floorNo)}${shop.shopNumber ? ` · Unit ${escapeHtml(shop.shopNumber)}` : ''}</p>
          <p><strong>Category:</strong> ${escapeHtml(shop.shopType)}</p>
          <p><strong>Hours Status:</strong> ${escapeHtml(statusText)}</p>
          ${phone ? `<p><strong>Phone:</strong> ${escapeHtml(phone)}</p>` : ''}
          ${brand ? `<p><strong>Brand:</strong> <a href="${escapeHtml(buildCityBrandCanonicalPath(citySlug, brand.slug))}">${escapeHtml(brand.name)}</a></p>` : ''}
          ${directionsUrl ? `<p><a href="${escapeHtml(directionsUrl)}">Directions</a></p>` : ''}
        </section>`,
        jsonLdBlocks: [outletJsonLd],
      }),
    };
  }

  return renderNotFoundOrGone(options.origin, cleanPath, 404, 'Page', '/malls');
}
