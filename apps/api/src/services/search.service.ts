import { Types } from 'mongoose';
import {
  AUDIENCE_CODES,
  AudienceCode,
  BrandDTO,
  buildPaginationMeta,
  CategoryDTO,
  CityDTO,
  evaluateOpeningStatus,
  MallDTO,
  normalizeCityText,
  normalizePagination,
  normalizeSlug,
  parseShoppingIntent,
  PUBLIC_VISIBLE_STATUSES,
  rankMallsForIntent,
  ShopDTO,
  ShoppingIntentSearchResponseDTO,
} from '@mallcity/shared';
import { BrandModel } from '../models/brand.model';
import { CategoryModel } from '../models/category.model';
import { CityModel } from '../models/city.model';
import { MallModel } from '../models/mall.model';
import { ShopModel } from '../models/shop.model';

export interface ShoppingIntentSearchQuery {
  q?: string;
  city?: string;
  cityId?: string;
  category?: string | string[];
  audience?: string | string[];
  brand?: string | string[];
  onlyMatches?: boolean | string;
  openNow?: boolean | string;
  at?: string | Date;
  page?: number;
  limit?: number;
}

function toList(val?: string | string[]): string[] {
  if (!val) return [];
  const raw = Array.isArray(val) ? val : [val];
  return raw
    .flatMap((item) => item.split(','))
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.toUpperCase() !== 'ALL');
}

function cityMatchesTerm(city: CityDTO, term: string): boolean {
  const clean = normalizeCityText(term);
  const slug = normalizeSlug(term);
  if (!clean && !slug) return false;
  const candidates = [city.name, city.displayName, city.slug, ...(city.aliases ?? [])];
  return candidates.some(
    (c) => typeof c === 'string' && (normalizeCityText(c) === clean || normalizeSlug(c) === slug),
  );
}

export async function executeShoppingIntentSearch(
  query: ShoppingIntentSearchQuery = {},
): Promise<ShoppingIntentSearchResponseDTO> {
  const rawQuery = (query.q || '').trim();
  const onlyMatches = query.onlyMatches === true || query.onlyMatches === 'true';
  const explicitOpenNow = query.openNow === true || query.openNow === 'true';
  const evalDate =
    query.at instanceof Date
      ? query.at
      : typeof query.at === 'string' && query.at.trim()
        ? new Date(query.at)
        : new Date();
  const validEvalDate = Number.isNaN(evalDate.getTime()) ? new Date() : evalDate;
  const { page, limit } = normalizePagination({
    page: query.page,
    limit: query.limit,
  });

  const [cityDocs, categoryDocs, brandDocs] = await Promise.all([
    CityModel.find({ isActive: { $ne: false } }).sort({ name: 1, _id: 1 }),
    CategoryModel.find({ isActive: { $ne: false } }).sort({ name: 1, _id: 1 }),
    BrandModel.find({ isActive: { $ne: false } }).sort({ name: 1, _id: 1 }),
  ]);

  const cities = cityDocs.map((d) => d.toJSON() as unknown as CityDTO);
  const categories = categoryDocs.map((d) => d.toJSON() as unknown as CategoryDTO);
  const brands = brandDocs.map((d) => d.toJSON() as unknown as BrandDTO);

  const parsed = parseShoppingIntent({
    query: rawQuery,
    cities,
    categories,
    brands,
  });

  const overrideCategories = toList(query.category);
  const overrideAudiences = toList(query.audience)
    .map((a) => a.toUpperCase())
    .filter((a): a is AudienceCode => (AUDIENCE_CODES as readonly string[]).includes(a));
  const overrideBrands = toList(query.brand);

  if (overrideCategories.length > 0) {
    parsed.matchedCategorySlugs = overrideCategories.map(normalizeSlug);
    parsed.matchedCategoryNames = overrideCategories.map(
      (slug) =>
        categories.find((c) => normalizeSlug(c.slug) === normalizeSlug(slug))?.name ?? slug,
    );
  }
  if (overrideAudiences.length > 0) {
    parsed.audiences = overrideAudiences;
  }
  if (overrideBrands.length > 0) {
    parsed.matchedBrandSlugs = overrideBrands.map(normalizeSlug);
    parsed.matchedBrandNames = overrideBrands.map(
      (slug) => brands.find((b) => normalizeSlug(b.slug) === normalizeSlug(slug))?.name ?? slug,
    );
  }
  if (explicitOpenNow) {
    parsed.openNow = true;
  }

  // Resolve target active city safely from explicit cityId/city param or parsed city mention.
  let matchedCities: CityDTO[] = [];
  const requestedCityTerm = (query.cityId || query.city || parsed.cityQuery || '').trim();

  if (query.cityId && query.cityId.trim()) {
    matchedCities = cities.filter((c) => (c.id || c._id) === query.cityId?.trim());
  } else if (query.city && query.city.trim()) {
    matchedCities = cities.filter((c) => cityMatchesTerm(c, query.city!));
  } else if (parsed.cityQuery) {
    matchedCities = cities.filter((c) => cityMatchesTerm(c, parsed.cityQuery!));
  } else if (cities.length > 0) {
    // Default to Gurugram pilot city when no city was specified in query or filter.
    const defaultCity =
      cities.find((c) => normalizeSlug(c.slug || c.name) === 'gurugram') ?? cities[0];
    if (defaultCity) matchedCities = [defaultCity];
  }

  if (matchedCities.length > 1) {
    return {
      query: rawQuery,
      parsedIntent: parsed,
      ambiguousCities: matchedCities,
      onlyMatches,
      totalMatchedMalls: 0,
      rankedMalls: [],
      meta: buildPaginationMeta(0, page, limit),
    };
  }

  const targetCity = matchedCities[0];
  if (!targetCity) {
    return {
      query: rawQuery,
      parsedIntent: parsed,
      ...(requestedCityTerm ? { unavailableCity: requestedCityTerm } : {}),
      onlyMatches,
      totalMatchedMalls: 0,
      rankedMalls: [],
      meta: buildPaginationMeta(0, page, limit),
    };
  }

  const targetCityObjectId = new Types.ObjectId(String(targetCity.id || targetCity._id));
  const mallDocs = await MallModel.find({
    cityId: { $in: [targetCityObjectId, String(targetCityObjectId)] },
    $or: [
      { status: { $in: [...PUBLIC_VISIBLE_STATUSES] } },
      { status: { $exists: false } },
    ],
  }).sort({ name: 1, _id: 1 });

  const mallDtos: MallDTO[] = mallDocs.map((m) => {
    const dto = m.toJSON() as unknown as MallDTO;
    return {
      ...dto,
      openingStatus: evaluateOpeningStatus({
        now: validEvalDate,
        timezone: targetCity.timezone,
        entityStatus: dto.status,
        closureReason: dto.closureReason,
        mallWeeklyHours: dto.openingHours,
        mallExceptions: dto.exceptions,
      }),
    };
  });

  const mallById = new Map(mallDtos.map((m) => [String(m.id || m._id), m]));
  const mallRefs = mallDocs.flatMap((m) => [m._id, String(m._id)]);

  const shopDocs =
    mallRefs.length > 0
      ? await ShopModel.find({
          mallId: { $in: mallRefs },
          $or: [
            { status: { $in: [...PUBLIC_VISIBLE_STATUSES] } },
            { status: { $exists: false } },
          ],
        }).sort({ name: 1, _id: 1 })
      : [];

  const shopDtos: ShopDTO[] = shopDocs.map((s) => {
    const dto = s.toJSON() as unknown as ShopDTO;
    const parentMall = dto.mallId ? mallById.get(dto.mallId) : undefined;
    return {
      ...dto,
      openingStatus: evaluateOpeningStatus({
        now: validEvalDate,
        timezone: targetCity.timezone,
        entityStatus: dto.status,
        mallStatus: parentMall?.status,
        closureReason: dto.closureReason ?? parentMall?.closureReason,
        hoursMode: dto.hoursMode,
        outletWeeklyHours: dto.openingHours,
        outletExceptions: dto.exceptions,
        mallWeeklyHours: parentMall?.openingHours,
        mallExceptions: parentMall?.exceptions,
      }),
    };
  });

  const rankedAll = rankMallsForIntent({
    malls: mallDtos,
    shops: shopDtos,
    categories,
    brands,
    parsedIntent: parsed,
  });

  const totalMatchedMalls = rankedAll.filter((r) => r.matchState === 'MATCH').length;
  const visible = onlyMatches ? rankedAll.filter((r) => r.matchState === 'MATCH') : rankedAll;
  const skip = (page - 1) * limit;
  const pagedItems = visible.slice(skip, skip + limit);

  const topWinner = rankedAll.find((r) => r.matchState === 'MATCH');
  const topRecommendation = topWinner
    ? `${topWinner.mall.name} leads with ${topWinner.matchingCount} verified matching ${topWinner.matchingCount === 1 ? 'outlet' : 'outlets'}.`
    : undefined;

  return {
    query: rawQuery,
    parsedIntent: parsed,
    city: targetCity,
    onlyMatches,
    totalMatchedMalls,
    ...(topRecommendation ? { topRecommendation } : {}),
    rankedMalls: pagedItems,
    meta: buildPaginationMeta(visible.length, page, limit),
  };
}
