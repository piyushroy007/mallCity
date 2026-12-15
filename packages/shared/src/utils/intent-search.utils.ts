import { BrandDTO } from '../models/brand.dto';
import { AudienceCode, CategoryDTO } from '../models/category.dto';
import { CityDTO } from '../models/city.dto';
import { MallDTO } from '../models/mall.dto';
import {
  IntentMallMatchState,
  ParsedSearchIntentDTO,
  RankedSearchMallDTO,
  SearchOutletPreviewDTO,
} from '../models/search.dto';
import { ShopDTO } from '../models/shop.dto';
import { expandCategoryFilterSet } from './category.utils';
import { normalizeCityText, normalizeSlug } from './city.utils';
import { normalizeFloorCode, resolveMallDirectionsUrl } from './mall.utils';

const STOP_WORDS = new Set([
  'i',
  'want',
  'to',
  'buy',
  'find',
  'looking',
  'for',
  'where',
  'can',
  'which',
  'mall',
  'malls',
  'should',
  'visit',
  'near',
  'me',
  'in',
  'at',
  'the',
  'a',
  'an',
  'is',
  'are',
  'have',
  'has',
  'with',
  'sell',
  'sells',
  'selling',
  'store',
  'stores',
  'shop',
  'shops',
  'outlet',
  'outlets',
  'and',
  'or',
  'on',
  'floor',
  'level',
  'best',
  'top',
  'right',
  'now',
]);

const AUDIENCE_KEYWORDS: ReadonlyArray<{ pattern: RegExp; code: AudienceCode }> = [
  { pattern: /\b(kids?|children(?:'s)?|childrens?|boys?|girls?|toddler)\b/i, code: 'KIDS' },
  { pattern: /\b(women(?:'s)?|womens?|ladies|female)\b/i, code: 'WOMEN' },
  { pattern: /\b(men(?:'s)?|mens?|gents|male)\b/i, code: 'MEN' },
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getId(item: { id?: string; _id?: string }): string {
  return String(item.id || item._id || '');
}

function matchesWholePhrase(haystack: string, phrase: string): boolean {
  const cleanPhrase = normalizeCityText(phrase);
  if (!cleanPhrase) return false;
  const regex = new RegExp(`(?:^|\\b)${escapeRegExp(cleanPhrase)}(?:\\b|$)`, 'i');
  return regex.test(haystack);
}

/**
 * Parse natural language shopping questions ("I want to buy sports shoes in Bangalore",
 * "Where can I buy children's shoes?", "Which malls have Nike, Adidas and Puma?")
 * into canonical category, audience, brand, city, floor, and openNow intent tokens.
 */
export function parseShoppingIntent(input: {
  query: string;
  cities: ReadonlyArray<CityDTO>;
  categories: ReadonlyArray<CategoryDTO>;
  brands: ReadonlyArray<BrandDTO>;
}): ParsedSearchIntentDTO {
  const rawQuery = input.query.trim();
  const normalized = rawQuery
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/[^a-z0-9\s-&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const audiences: AudienceCode[] = [];
  for (const rule of AUDIENCE_KEYWORDS) {
    if (rule.pattern.test(rawQuery) && !audiences.includes(rule.code)) {
      audiences.push(rule.code);
    }
  }

  const openNow = /\bopen\s*(?:now|right\s*now)\b/i.test(rawQuery);

  let cityQuery: string | undefined;
  const cityTerms: Array<{ term: string; city: CityDTO }> = [];
  for (const city of input.cities) {
    if (city.isActive === false) continue;
    for (const candidate of [city.name, city.displayName, city.slug, ...(city.aliases ?? [])]) {
      if (typeof candidate === 'string' && candidate.trim()) {
        cityTerms.push({ term: normalizeCityText(candidate), city });
      }
    }
  }
  cityTerms.sort((a, b) => b.term.length - a.term.length);
  for (const entry of cityTerms) {
    if (matchesWholePhrase(normalized, entry.term)) {
      cityQuery = entry.term;
      break;
    }
  }
  if (!cityQuery) {
    const inCityMatch = /\bin\s+([a-z][a-z\s-]{1,32})$/i.exec(normalized);
    if (inCityMatch) {
      cityQuery = normalizeCityText(inCityMatch[1]);
    }
  }

  const floorCodes: string[] = [];
  const floorMatches = rawQuery.match(/\b(?:LG|B\d+|M\d+|L\d+|G)\b/gi) ?? [];
  for (const token of floorMatches) {
    const code = normalizeFloorCode(token);
    if (code && !floorCodes.includes(code)) {
      floorCodes.push(code);
    }
  }

  // Match categories by longest phrase first so "sports shoes" wins cleanly before "shoes".
  const matchedCategories: CategoryDTO[] = [];
  const categoryEntries: Array<{ phrase: string; cat: CategoryDTO }> = [];
  for (const cat of input.categories) {
    if (cat.isActive === false) continue;
    const phrases = [cat.name, cat.slug.replace(/-/g, ' '), ...(cat.aliases ?? [])];
    for (const p of phrases) {
      const clean = normalizeCityText(p);
      if (clean.length >= 2) {
        categoryEntries.push({ phrase: clean, cat });
      }
    }
  }
  categoryEntries.sort((a, b) => b.phrase.length - a.phrase.length);

  let remainingText = normalized;
  if (cityQuery) {
    remainingText = remainingText
      .replace(new RegExp(`(?:^|\\b)${escapeRegExp(cityQuery)}(?:\\b|$)`, 'gi'), ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  for (const entry of categoryEntries) {
    if (matchesWholePhrase(remainingText, entry.phrase)) {
      const exists = matchedCategories.some((c) => c.slug === entry.cat.slug);
      if (!exists) {
        matchedCategories.push(entry.cat);
      }
      remainingText = remainingText
        .replace(new RegExp(`(?:^|\\b)${escapeRegExp(entry.phrase)}(?:\\b|$)`, 'gi'), ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
  }

  // Filter out broader ancestor categories when a more specific child category was already matched.
  const matchedIds = new Set(matchedCategories.map((c) => getId(c)));
  const parentMatchedIds = new Set<string>();
  for (const cat of matchedCategories) {
    if (cat.parentId && matchedIds.has(String(cat.parentId))) {
      parentMatchedIds.add(String(cat.parentId));
    }
  }
  const specificCategories = matchedCategories.filter((c) => !parentMatchedIds.has(getId(c)));

  const matchedBrands: BrandDTO[] = [];
  const brandEntries: Array<{ phrase: string; brand: BrandDTO }> = [];
  for (const brand of input.brands) {
    if (brand.isActive === false) continue;
    for (const candidate of [brand.name, brand.slug.replace(/-/g, ' '), ...(brand.aliases ?? [])]) {
      const clean = normalizeCityText(candidate);
      if (clean.length >= 2) {
        brandEntries.push({ phrase: clean, brand });
      }
    }
  }
  brandEntries.sort((a, b) => b.phrase.length - a.phrase.length);
  for (const entry of brandEntries) {
    if (matchesWholePhrase(normalized, entry.phrase)) {
      if (!matchedBrands.some((b) => b.slug === entry.brand.slug)) {
        matchedBrands.push(entry.brand);
      }
      remainingText = remainingText
        .replace(new RegExp(`(?:^|\\b)${escapeRegExp(entry.phrase)}(?:\\b|$)`, 'gi'), ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
  }

  // Strip audience tokens before computing residual free keywords.
  let freeSource = remainingText;
  for (const rule of AUDIENCE_KEYWORDS) {
    freeSource = freeSource.replace(new RegExp(rule.pattern.source, 'gi'), ' ');
  }
  const freeKeywords = Array.from(
    new Set(
      freeSource
        .split(/\s+/)
        .map((w) => w.trim())
        .filter(
          (w) =>
            w.length >= 2 &&
            !STOP_WORDS.has(w) &&
            !floorCodes.includes(normalizeFloorCode(w)),
        ),
    ),
  );

  return {
    rawQuery,
    ...(cityQuery ? { cityQuery } : {}),
    matchedCategorySlugs: specificCategories.map((c) => c.slug),
    matchedCategoryNames: specificCategories.map((c) => c.name),
    audiences,
    matchedBrandSlugs: matchedBrands.map((b) => b.slug),
    matchedBrandNames: matchedBrands.map((b) => b.name),
    floorCodes,
    openNow,
    freeKeywords,
  };
}

/**
 * Evaluate and rank published malls in one city for a parsed shopping intent.
 * Separates matching malls (descending count), verified zero-match malls, and
 * incomplete/unknown-coverage malls while counting multi-floor outlets once.
 */
export function rankMallsForIntent(input: {
  malls: ReadonlyArray<MallDTO>;
  shops: ReadonlyArray<ShopDTO>;
  categories: ReadonlyArray<CategoryDTO>;
  brands: ReadonlyArray<BrandDTO>;
  parsedIntent: ParsedSearchIntentDTO;
}): RankedSearchMallDTO[] {
  const { malls, shops, categories, brands, parsedIntent } = input;

  const hasStructuredConstraint =
    parsedIntent.matchedCategorySlugs.length > 0 ||
    parsedIntent.matchedBrandSlugs.length > 0 ||
    parsedIntent.audiences.length > 0 ||
    parsedIntent.floorCodes.length > 0 ||
    parsedIntent.openNow ||
    parsedIntent.freeKeywords.length > 0;

  const expandedCats = expandCategoryFilterSet(
    categories,
    parsedIntent.matchedCategorySlugs,
  );
  const expandedCatIds = new Set(expandedCats.categoryIds);
  const expandedCatSlugs = new Set(expandedCats.categorySlugs.map(normalizeSlug));
  const expandedCatNames = new Set(expandedCats.categoryNames.map((n) => n.toLowerCase()));

  const brandBySlug = new Map(brands.map((b) => [normalizeSlug(b.slug), b]));
  const targetBrandIds = new Set<string>();
  const targetBrandNames = new Set<string>();
  for (const slug of parsedIntent.matchedBrandSlugs) {
    const b = brandBySlug.get(normalizeSlug(slug));
    if (b) {
      if (getId(b)) targetBrandIds.add(getId(b));
      targetBrandNames.add(b.name.trim().toLowerCase());
      for (const a of b.aliases ?? []) {
        targetBrandNames.add(a.trim().toLowerCase());
      }
    }
  }

  const shopsByMallId = new Map<string, ShopDTO[]>();
  for (const shop of shops) {
    const st = shop.status ?? 'ACTIVE';
    if (st !== 'ACTIVE' && st !== 'TEMPORARILY_CLOSED') continue;
    const mallKey = String(shop.mallId || '');
    if (!mallKey) continue;
    const list = shopsByMallId.get(mallKey) ?? [];
    list.push(shop);
    shopsByMallId.set(mallKey, list);
  }

  const results: RankedSearchMallDTO[] = [];
  for (const mall of malls) {
    const mallSt = mall.status ?? 'ACTIVE';
    if (mallSt !== 'ACTIVE' && mallSt !== 'TEMPORARILY_CLOSED') continue;

    const mallId = getId(mall);
    const mallShops = shopsByMallId.get(mallId) ?? [];

    const matchedOutletMap = new Map<string, ShopDTO>();
    const matchedBrandKeys = new Set<string>();

    for (const shop of mallShops) {
      if (!hasStructuredConstraint) continue;

      if (parsedIntent.openNow && shop.openingStatus?.status !== 'OPEN') {
        continue;
      }

      if (parsedIntent.floorCodes.length > 0) {
        const floors = (shop.floorCodes?.length ? shop.floorCodes : shop.floorNo ? [shop.floorNo] : [])
          .map(normalizeFloorCode);
        if (!parsedIntent.floorCodes.some((f) => floors.includes(f))) {
          continue;
        }
      }

      if (parsedIntent.matchedBrandSlugs.length > 0) {
        const shopBrandMatch =
          (shop.brandId && targetBrandIds.has(String(shop.brandId))) ||
          targetBrandNames.has(shop.name.trim().toLowerCase());
        if (!shopBrandMatch) continue;
      }

      if (parsedIntent.matchedCategorySlugs.length > 0 || parsedIntent.audiences.length > 0) {
        const offerings = shop.offerings ?? [];
        const matchesCat = (o: NonNullable<ShopDTO['offerings']>[number]) =>
          expandedCatIds.has(String(o.categoryId || '')) ||
          expandedCatSlugs.has(normalizeSlug(o.categorySlug || '')) ||
          expandedCatNames.has((o.categoryName || '').trim().toLowerCase());
        const matchesAud = (o: NonNullable<ShopDTO['offerings']>[number]) =>
          (o.audiences ?? []).some((a) => parsedIntent.audiences.includes(a));

        if (parsedIntent.matchedCategorySlugs.length > 0 && parsedIntent.audiences.length > 0) {
          if (!offerings.some((o) => matchesCat(o) && matchesAud(o))) continue;
        } else if (parsedIntent.matchedCategorySlugs.length > 0) {
          const legacyHit =
            offerings.length === 0 &&
            expandedCatNames.has((shop.shopType || '').trim().toLowerCase());
          if (!legacyHit && !offerings.some(matchesCat)) continue;
        } else if (parsedIntent.audiences.length > 0) {
          if (!offerings.some(matchesAud)) continue;
        }
      }

      if (
        parsedIntent.freeKeywords.length > 0 &&
        parsedIntent.matchedCategorySlugs.length === 0 &&
        parsedIntent.matchedBrandSlugs.length === 0
      ) {
        const haystack = [
          shop.name,
          shop.description,
          shop.shopType,
          shop.shopNumber || '',
          ...(shop.offerings ?? []).map((o) => o.categoryName || ''),
        ]
          .join(' ')
          .toLowerCase();
        if (!parsedIntent.freeKeywords.some((kw) => haystack.includes(kw))) {
          continue;
        }
      }

      const uniqueShopKey = getId(shop) || `${mallId}::${shop.slug || shop.name}`;
      matchedOutletMap.set(uniqueShopKey, shop);
      const brandIdentity = shop.brandId ? String(shop.brandId) : shop.name.trim().toLowerCase();
      matchedBrandKeys.add(brandIdentity);
    }

    const matchedShops = Array.from(matchedOutletMap.values()).sort(
      (a, b) => a.name.localeCompare(b.name) || getId(a).localeCompare(getId(b)),
    );
    const matchingCount = matchedShops.length;
    const matchedBrandCount =
      parsedIntent.matchedBrandSlugs.length > 0 ? matchedBrandKeys.size : matchingCount > 0 ? 1 : 0;

    let matchState: IntentMallMatchState;
    if (matchingCount > 0) {
      matchState = 'MATCH';
    } else if (mall.coverage === 'verified') {
      matchState = 'VERIFIED_ZERO';
    } else {
      matchState = 'UNVERIFIED_ZERO';
    }

    const previewShops: SearchOutletPreviewDTO[] = matchedShops.slice(0, 8).map((s) => ({
      id: getId(s),
      name: s.name,
      slug: s.slug,
      shopNumber: s.shopNumber,
      floorCodes: s.floorCodes?.length ? s.floorCodes : s.floorNo ? [s.floorNo] : [],
      floorNo: s.floorNo,
      status: s.status,
      openingStatus: s.openingStatus,
    }));

    const previewNames = previewShops
      .slice(0, 3)
      .map((s) => `${s.name}${s.floorCodes.length ? ` (${s.floorCodes.join('/')})` : ''}`)
      .join(', ');

    let explanation: string;
    if (matchingCount > 0) {
      explanation =
        parsedIntent.matchedBrandSlugs.length > 1
          ? `${matchedBrandCount} of ${parsedIntent.matchedBrandSlugs.length} requested brands (${matchingCount} ${matchingCount === 1 ? 'outlet' : 'outlets'}): ${previewNames}`
          : `${matchingCount} matching ${matchingCount === 1 ? 'outlet' : 'outlets'}: ${previewNames}`;
    } else if (matchState === 'VERIFIED_ZERO') {
      explanation = 'Verified catalog — 0 matching outlets listed.';
    } else {
      explanation = 'Partial or unverified catalog — coverage incomplete.';
    }

    const directionsUrl = resolveMallDirectionsUrl(mall);
    results.push({
      mall: {
        ...mall,
        ...(directionsUrl ? { directionsUrl } : {}),
      },
      matchingCount,
      matchedBrandCount,
      matchState,
      explanation,
      matchingShops: previewShops,
    });
  }

  const tierOrder: Record<IntentMallMatchState, number> = {
    MATCH: 0,
    VERIFIED_ZERO: 1,
    UNVERIFIED_ZERO: 2,
  };

  results.sort((a, b) => {
    const tierDiff = tierOrder[a.matchState] - tierOrder[b.matchState];
    if (tierDiff !== 0) return tierDiff;
    if (a.matchState === 'MATCH') {
      if (parsedIntent.matchedBrandSlugs.length > 1 && b.matchedBrandCount !== a.matchedBrandCount) {
        return b.matchedBrandCount - a.matchedBrandCount;
      }
      if (b.matchingCount !== a.matchingCount) {
        return b.matchingCount - a.matchingCount;
      }
      const covA = a.mall.coverage === 'verified' ? 1 : 0;
      const covB = b.mall.coverage === 'verified' ? 1 : 0;
      if (covB !== covA) return covB - covA;
    }
    return (
      a.mall.name.localeCompare(b.mall.name) ||
      getId(a.mall).localeCompare(getId(b.mall))
    );
  });

  return results;
}
