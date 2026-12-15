import { BrandDTO } from '../models/brand.dto';
import { CityDTO } from '../models/city.dto';
import { MallDTO } from '../models/mall.dto';
import { ShopDTO } from '../models/shop.dto';
import { WEEKDAYS, Weekday } from '../models/hours.dto';
import { normalizeSlug } from './city.utils';
import { formatAddressSummary } from './mall.utils';

export interface BreadcrumbItemDTO {
  name: string;
  path: string;
}

const COUNTRY_SLUGS: Record<string, string> = {
  IN: 'india',
  AE: 'uae',
  SG: 'singapore',
  US: 'usa',
  GB: 'uk',
};

const WEEKDAY_SCHEMA_NAMES: Record<Weekday, string> = {
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
  SUN: 'Sunday',
};

const DINING_CATEGORY_SLUGS = new Set([
  'food-and-beverages',
  'restaurant',
  'cafe',
  'fast-food',
  'desserts',
  'food-court',
]);

export function normalizeOrigin(origin?: string): string {
  const clean = (origin || 'https://mallcity.example').trim().replace(/\/+$/, '');
  return clean || 'https://mallcity.example';
}

export function toAbsoluteUrl(origin: string, path: string): string {
  const base = normalizeOrigin(origin);
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export function buildCountrySlug(countryCode?: string): string {
  const upper = (countryCode || 'IN').trim().toUpperCase();
  return COUNTRY_SLUGS[upper] ?? (normalizeSlug(countryCode || 'india') || 'india');
}

export function buildCityRegionCanonicalPath(city: Pick<CityDTO, 'name' | 'slug' | 'state' | 'countryCode'>): string {
  const country = buildCountrySlug(city.countryCode);
  const state = normalizeSlug(city.state) || 'state';
  const slug = city.slug || normalizeSlug(city.name);
  return `/${country}/${state}/${slug}`;
}

export function buildCityCanonicalPath(
  city: Pick<CityDTO, 'name' | 'slug' | 'state' | 'countryCode'>,
  hasDuplicateName = false,
): string {
  if (hasDuplicateName) {
    return buildCityRegionCanonicalPath(city);
  }
  const slug = city.slug || normalizeSlug(city.name);
  return `/${slug}/malls`;
}

export function buildMallCanonicalPath(citySlug: string, mallSlug: string): string {
  return `/${normalizeSlug(citySlug)}/${normalizeSlug(mallSlug)}`;
}

export function buildShopCanonicalPath(
  citySlug: string,
  mallSlug: string,
  shopSlug: string,
): string {
  return `/${normalizeSlug(citySlug)}/${normalizeSlug(mallSlug)}/${normalizeSlug(shopSlug)}`;
}

export function buildCityCategoryCanonicalPath(citySlug: string, categorySlug: string): string {
  return `/${normalizeSlug(citySlug)}/${normalizeSlug(categorySlug)}`;
}

export function buildCityBrandCanonicalPath(citySlug: string, brandSlug: string): string {
  return `/${normalizeSlug(citySlug)}/brands/${normalizeSlug(brandSlug)}`;
}

export function buildOpeningHoursSpecJsonLd(
  schedule?: MallDTO['openingHours'],
): Array<Record<string, unknown>> {
  if (!schedule || schedule.length === 0) return [];
  const specs: Array<Record<string, unknown>> = [];
  for (const row of schedule) {
    if (row.isClosed || !row.intervals || row.intervals.length === 0) continue;
    const dayUrl = `https://schema.org/${WEEKDAY_SCHEMA_NAMES[row.day] ?? WEEKDAYS[0]}`;
    for (const interval of row.intervals) {
      specs.push({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: dayUrl,
        opens: interval.open,
        closes: interval.close,
      });
    }
  }
  return specs;
}

export function buildBreadcrumbJsonLd(
  origin: string,
  items: ReadonlyArray<BreadcrumbItemDTO>,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(origin, item.path),
    })),
  };
}

export function buildShoppingCenterJsonLd(
  mall: MallDTO,
  canonicalUrl: string,
): Record<string, unknown> {
  const addressSummary = formatAddressSummary(mall.addressDetails, mall.address);
  const openingHoursSpecification = buildOpeningHoursSpecJsonLd(mall.openingHours);
  const coords = mall.location?.coordinates;

  return {
    '@context': 'https://schema.org',
    '@type': 'ShoppingCenter',
    name: mall.name,
    url: canonicalUrl,
    ...(mall.description ? { description: mall.description } : {}),
    ...(mall.contact?.phone ? { telephone: mall.contact.phone } : {}),
    ...(addressSummary
      ? {
          address: {
            '@type': 'PostalAddress',
            streetAddress: mall.addressDetails?.street || addressSummary,
            addressLocality: mall.addressDetails?.locality || mall.city,
            ...(mall.addressDetails?.postalCode ? { postalCode: mall.addressDetails.postalCode } : {}),
          },
        }
      : {}),
    ...(Array.isArray(coords) && coords.length === 2
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: coords[1],
            longitude: coords[0],
          },
        }
      : {}),
    ...(openingHoursSpecification.length > 0 ? { openingHoursSpecification } : {}),
  };
}

export function isDiningOutlet(shop: Pick<ShopDTO, 'shopType' | 'offerings' | 'cuisineIds'>): boolean {
  if (shop.cuisineIds && shop.cuisineIds.length > 0) return true;
  if (
    (shop.offerings ?? []).some((o) =>
      DINING_CATEGORY_SLUGS.has(normalizeSlug(o.categorySlug || o.categoryName || '')),
    )
  ) {
    return true;
  }
  const typeSlug = normalizeSlug(shop.shopType || '');
  return DINING_CATEGORY_SLUGS.has(typeSlug) || typeSlug.includes('dining') || typeSlug.includes('restaurant');
}

export function buildOutletJsonLd(
  shop: ShopDTO,
  mall: MallDTO | undefined,
  brand: BrandDTO | undefined,
  canonicalUrl: string,
): Record<string, unknown> {
  const phone = (shop.contact?.phone || shop.contactNumber || '').trim();
  const address = shop.address || (mall ? formatAddressSummary(mall.addressDetails, mall.address) : '');
  const schedule = shop.hoursMode === 'OVERRIDE' && shop.openingHours?.length
    ? shop.openingHours
    : mall?.openingHours;
  const openingHoursSpecification = buildOpeningHoursSpecJsonLd(schedule);

  return {
    '@context': 'https://schema.org',
    '@type': isDiningOutlet(shop) ? 'Restaurant' : 'Store',
    name: shop.name,
    url: canonicalUrl,
    ...(shop.description ? { description: shop.description } : {}),
    ...(phone ? { telephone: phone } : {}),
    ...(brand?.name ? { brand: { '@type': 'Brand', name: brand.name } } : {}),
    ...(mall?.name
      ? {
          containedInPlace: {
            '@type': 'ShoppingCenter',
            name: mall.name,
            ...(address ? { address } : {}),
          },
        }
      : address
        ? { address }
        : {}),
    ...(openingHoursSpecification.length > 0 ? { openingHoursSpecification } : {}),
  };
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildXmlSitemap(urls: ReadonlyArray<string>): string {
  const unique = Array.from(new Set(urls.map((u) => u.trim()).filter(Boolean)));
  const entries = unique
    .map((u) => `  <url>\n    <loc>${escapeXml(u)}</loc>\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
