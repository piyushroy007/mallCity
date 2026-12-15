import httpStatus from 'http-status';
import { Types } from 'mongoose';
import {
  AUDIENCE_CODES,
  AudienceCode,
  BrandDTO,
  buildPaginationMeta,
  CATALOG_STATUSES,
  CreateShopDTO,
  evaluateOpeningStatus,
  MallDTO,
  normalizeFloorCode,
  normalizePagination,
  normalizeSlug,
  PagedResponseDTO,
  paginateArray,
  PaginationQueryDTO,
  PUBLIC_VISIBLE_STATUSES,
  resolveMallDirectionsUrl,
  ShopDetailResponseDTO,
  ShopDTO,
  ShopOfferingDTO,
  UpdateShopDTO,
} from '@mallcity/shared';
import { BrandModel } from '../models/brand.model';
import { CategoryModel } from '../models/category.model';
import { CityModel } from '../models/city.model';
import { MallDocument, MallModel } from '../models/mall.model';
import { ShopDocument, ShopModel, ShopOfferingDocument } from '../models/shop.model';
import { ApiError } from '../utils/ApiError';
import {
  buildShopFilter,
  escapeRegex,
  exactCaseInsensitiveRegex,
  resolveMallReference,
  toObjectId,
} from './catalog-relationship.service';
import { expandCategoryFilterTerms } from './category.service';

export interface ShopListQuery {
  mallId?: string;
  mallName?: string;
  cityId?: string;
  city?: string;
  brandId?: string;
  floor?: string | string[];
  floorNo?: string | string[];
  category?: string | string[];
  shopType?: string | string[];
  audience?: string | string[];
  cuisine?: string | string[];
  status?: string;
  q?: string;
  openNow?: boolean | string;
  at?: string | Date;
  includeUnpublished?: boolean | string;
}

function parseEvalDate(at?: string | Date): Date {
  if (at instanceof Date) return at;
  if (typeof at === 'string' && at.trim()) {
    const parsed = new Date(at);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function toStringArray(value?: string | string[]): string[] {
  if (!value) return [];
  const items = Array.isArray(value) ? value : [value];
  return items
    .flatMap((entry) => entry.split(','))
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.toUpperCase() !== 'ALL');
}

function validateFloorCodesAgainstMall(floorCodes: string[], mall: MallDocument): string[] {
  const normalized = Array.from(
    new Set(floorCodes.map((code) => normalizeFloorCode(code)).filter(Boolean)),
  );
  if (normalized.length === 0) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'At least one floor code is required');
  }

  if (Array.isArray(mall.floors) && mall.floors.length > 0) {
    const allowed = new Set(mall.floors.map((floor) => normalizeFloorCode(floor.code)));
    const invalid = normalized.filter((code) => !allowed.has(code));
    if (invalid.length > 0) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Floor code(s) "${invalid.join(', ')}" do not belong to mall "${mall.name}"`,
      );
    }
  }

  return normalized;
}

async function resolveOfferings(
  offerings?: ShopOfferingDTO[],
): Promise<ShopOfferingDocument[]> {
  if (!offerings || offerings.length === 0) return [];

  const categoryRefs = Array.from(new Set(offerings.map((item) => item.categoryId.trim()).filter(Boolean)));
  const objectIds: Types.ObjectId[] = [];
  const slugs: string[] = [];

  for (const ref of categoryRefs) {
    const objectId = toObjectId(ref);
    if (objectId) {
      objectIds.push(objectId);
    } else {
      slugs.push(normalizeSlug(ref));
    }
  }

  const foundCategories = await CategoryModel.find({
    isActive: { $ne: false },
    $or: [
      ...(objectIds.length > 0 ? [{ _id: { $in: objectIds } }] : []),
      ...(slugs.length > 0 ? [{ slug: { $in: slugs } }] : []),
    ],
  }).lean();

  const categoryByKey = new Map<string, { _id: Types.ObjectId; slug: string; name: string }>();
  for (const cat of foundCategories) {
    const entry = {
      _id: cat._id as Types.ObjectId,
      slug: cat.slug,
      name: cat.name,
    };
    categoryByKey.set(String(cat._id), entry);
    if (cat.slug) categoryByKey.set(cat.slug, entry);
  }

  const resolved: ShopOfferingDocument[] = [];
  for (const item of offerings) {
    const rawRef = item.categoryId.trim();
    const matched = categoryByKey.get(rawRef) ?? categoryByKey.get(normalizeSlug(rawRef));
    if (!matched) {
      throw new ApiError(
        httpStatus.NOT_FOUND,
        `Referenced category "${item.categoryId}" not found or inactive`,
      );
    }

    const audiences = Array.from(
      new Set(
        (item.audiences ?? [])
          .map((a) => a.trim().toUpperCase())
          .filter((a): a is AudienceCode => (AUDIENCE_CODES as readonly string[]).includes(a)),
      ),
    );

    resolved.push({
      categoryId: matched._id,
      categorySlug: matched.slug,
      categoryName: matched.name,
      audiences,
    });
  }

  return resolved;
}

async function resolveBrandObjectId(brandId?: string | null): Promise<Types.ObjectId | undefined> {
  if (!brandId) return undefined;
  const objectId = toObjectId(brandId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid brandId format');
  }
  const brand = await BrandModel.findById(objectId).select('_id isActive').lean();
  if (!brand || brand.isActive === false) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Referenced brand not found or inactive');
  }
  return objectId;
}

async function buildShopListFilter(query: ShopListQuery): Promise<Record<string, unknown>> {
  const includeUnpublished =
    query.includeUnpublished === true || query.includeUnpublished === 'true';

  const baseFilter = await buildShopFilter({
    mallId: query.mallId,
    mallName: query.mallName,
    cityId: query.cityId,
    city: query.city,
    status: query.status,
    includeUnpublished,
  });

  const clauses: Record<string, unknown>[] = [];
  if (Object.keys(baseFilter).length > 0) {
    clauses.push(baseFilter);
  }

  if (query.brandId && query.brandId.trim()) {
    const brandObjectId = toObjectId(query.brandId);
    if (!brandObjectId) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid brandId format');
    }
    clauses.push({ brandId: brandObjectId });
  }

  const floorTerms = [...toStringArray(query.floor), ...toStringArray(query.floorNo)];
  if (floorTerms.length > 0) {
    const normalizedCodes = Array.from(new Set(floorTerms.map(normalizeFloorCode)));
    const legacyRegexes = floorTerms.map((term) => exactCaseInsensitiveRegex(term));
    clauses.push({
      $or: [
        { floorCodes: { $in: normalizedCodes } },
        {
          $or: [{ floorCodes: { $size: 0 } }, { floorCodes: { $exists: false } }],
          floorNo: { $in: legacyRegexes },
        },
      ],
    });
  }

  const categoryTerms = [...toStringArray(query.category), ...toStringArray(query.shopType)];
  const audienceTerms = toStringArray(query.audience)
    .map((a) => a.toUpperCase())
    .filter((a): a is AudienceCode => (AUDIENCE_CODES as readonly string[]).includes(a));

  if (categoryTerms.length > 0 || audienceTerms.length > 0) {
    const elemMatch: Record<string, unknown> = {};

    if (categoryTerms.length > 0) {
      const expanded = await expandCategoryFilterTerms(categoryTerms);
      const idValues: Array<Types.ObjectId | string> = [];
      const slugValues: string[] = [...expanded.categorySlugs];

      for (const term of [...expanded.categoryIds, ...categoryTerms]) {
        const oid = toObjectId(term);
        if (oid) {
          idValues.push(oid, oid.toHexString());
        } else {
          const slug = normalizeSlug(term);
          if (slug) slugValues.push(slug);
        }
      }

      const categoryBranches: Record<string, unknown>[] = [];
      if (idValues.length > 0) {
        categoryBranches.push({ categoryId: { $in: idValues } });
      }
      if (slugValues.length > 0) {
        categoryBranches.push({ categorySlug: { $in: Array.from(new Set(slugValues)) } });
      }

      if (categoryBranches.length === 1) {
        Object.assign(elemMatch, categoryBranches[0]);
      } else if (categoryBranches.length > 1) {
        elemMatch.$or = categoryBranches;
      }

      if (audienceTerms.length > 0) {
        elemMatch.audiences = { $in: audienceTerms };
        clauses.push({ offerings: { $elemMatch: elemMatch } });
      } else {
        const legacyNames = Array.from(
          new Set([...expanded.categoryNames, ...categoryTerms].filter(Boolean)),
        ).map((name) => exactCaseInsensitiveRegex(name));

        clauses.push({
          $or: [
            { offerings: { $elemMatch: elemMatch } },
            { 'offerings.0': { $exists: false }, shopType: { $in: legacyNames } },
          ],
        });
      }
    } else if (audienceTerms.length > 0) {
      clauses.push({
        offerings: { $elemMatch: { audiences: { $in: audienceTerms } } },
      });
    }
  }

  const cuisineTerms = toStringArray(query.cuisine).map(normalizeSlug).filter(Boolean);
  if (cuisineTerms.length > 0) {
    clauses.push({ cuisineIds: { $in: cuisineTerms } });
  }

  if (query.q && query.q.trim()) {
    const searchRegex = new RegExp(escapeRegex(query.q.trim()), 'i');
    clauses.push({
      $or: [
        { name: searchRegex },
        { shopNumber: searchRegex },
        { description: searchRegex },
        { shopType: searchRegex },
        { mallName: searchRegex },
      ],
    });
  }

  return clauses.length === 0 ? {} : clauses.length === 1 ? clauses[0] : { $and: clauses };
}

async function hydrateAndEvaluateShops(
  shops: ShopDocument[],
  now: Date,
  includeUnpublished: boolean,
): Promise<ShopDTO[]> {
  if (shops.length === 0) return [];

  const mallIds = Array.from(
    new Set(shops.map((s) => (s.mallId ? String(s.mallId) : '')).filter(Boolean)),
  );
  const mallById = new Map<string, MallDTO>();
  const timezoneByCityId = new Map<string, string>();
  const inactiveCityIds = new Set<string>();

  if (mallIds.length > 0) {
    const malls = await MallModel.find({
      _id: { $in: mallIds.map((id) => new Types.ObjectId(id)) },
    });
    for (const mall of malls) {
      mallById.set(String(mall._id), mall.toJSON() as unknown as MallDTO);
    }

    const cityIds = Array.from(
      new Set(malls.map((m) => (m.cityId ? String(m.cityId) : '')).filter(Boolean)),
    );
    if (cityIds.length > 0) {
      const cities = await CityModel.find({
        _id: { $in: cityIds.map((id) => new Types.ObjectId(id)) },
      })
        .select('_id timezone isActive')
        .lean();
      for (const city of cities) {
        if (city.timezone) {
          timezoneByCityId.set(String(city._id), city.timezone);
        }
        if (city.isActive === false) {
          inactiveCityIds.add(String(city._id));
        }
      }
    }
  }

  const enriched: ShopDTO[] = [];
  for (const shop of shops) {
    const dto = shop.toJSON() as unknown as ShopDTO;
    const parentMall = dto.mallId ? mallById.get(dto.mallId) : undefined;
    if (!includeUnpublished) {
      if (parentMall?.status && !PUBLIC_VISIBLE_STATUSES.includes(parentMall.status)) {
        continue;
      }
      if (parentMall?.cityId && inactiveCityIds.has(parentMall.cityId)) {
        continue;
      }
    }
    const timezone = parentMall?.cityId ? timezoneByCityId.get(parentMall.cityId) : undefined;
    const openingStatus = evaluateOpeningStatus({
      now,
      timezone,
      entityStatus: dto.status,
      mallStatus: parentMall?.status,
      closureReason: dto.closureReason ?? parentMall?.closureReason,
      hoursMode: dto.hoursMode,
      outletWeeklyHours: dto.openingHours,
      outletExceptions: dto.exceptions,
      mallWeeklyHours: parentMall?.openingHours,
      mallExceptions: parentMall?.exceptions,
    });
    const directionsUrl = resolveMallDirectionsUrl(parentMall);
    enriched.push({
      ...dto,
      openingStatus,
      ...(directionsUrl ? { directionsUrl } : {}),
    });
  }

  return enriched;
}

/**
 * List shops with canonical mall/city refs, exact floorCodes membership,
 * $elemMatch category + audience filtering, cuisine, and text search.
 */
export async function listShops(query: ShopListQuery = {}): Promise<ShopDTO[]> {
  const includeUnpublished =
    query.includeUnpublished === true || query.includeUnpublished === 'true';
  const finalFilter = await buildShopListFilter(query);
  const shops = await ShopModel.find(finalFilter).sort({ name: 1, _id: 1 });
  const enriched = await hydrateAndEvaluateShops(
    shops,
    parseEvalDate(query.at),
    includeUnpublished,
  );
  const wantOpenNow = query.openNow === true || query.openNow === 'true';

  return wantOpenNow
    ? enriched.filter((shop) => shop.openingStatus?.status === 'OPEN')
    : enriched;
}

/** List shops with validated server-side pagination and stable { name: 1, _id: 1 } ordering. */
export async function listShopsPaged(
  query: ShopListQuery & PaginationQueryDTO = {},
): Promise<PagedResponseDTO<ShopDTO>> {
  const { page, limit, skip } = normalizePagination(query);
  const wantOpenNow = query.openNow === true || query.openNow === 'true';

  if (wantOpenNow) {
    const allOpen = await listShops(query);
    return paginateArray(allOpen, { page, limit });
  }

  const includeUnpublished =
    query.includeUnpublished === true || query.includeUnpublished === 'true';
  const finalFilter = await buildShopListFilter(query);
  const [total, pageDocs] = await Promise.all([
    ShopModel.countDocuments(finalFilter),
    ShopModel.find(finalFilter).sort({ name: 1, _id: 1 }).skip(skip).limit(limit),
  ]);
  const items = await hydrateAndEvaluateShops(
    pageDocs,
    parseEvalDate(query.at),
    includeUnpublished,
  );

  return {
    items,
    meta: buildPaginationMeta(total, page, limit),
  };
}

/**
 * Retrieve full shop details along with parent mall destination, directions link,
 * live openingStatus, and optional brand details.
 */
export async function getShopDetail(
  identifier: string,
  options: { mallId?: string; at?: string | Date; includeUnpublished?: boolean | string } = {},
): Promise<ShopDetailResponseDTO> {
  const trimmed = identifier.trim();
  const includeUnpublished =
    options.includeUnpublished === true || options.includeUnpublished === 'true';

  let shop: ShopDocument | null = null;
  const objectId = toObjectId(trimmed);

  if (objectId) {
    shop = await ShopModel.findById(objectId);
  } else if (trimmed) {
    const slug = normalizeSlug(trimmed);
    const query: Record<string, unknown> = { slug };
    if (options.mallId) {
      const mallObjectId = toObjectId(options.mallId);
      if (!mallObjectId) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid mallId format');
      }
      query.mallId = { $in: [mallObjectId, mallObjectId.toHexString()] };
    }
    const matches = await ShopModel.find(query);
    if (matches.length > 1) {
      throw new ApiError(
        httpStatus.CONFLICT,
        `Multiple outlets match slug "${slug}"; specify mallId`,
      );
    }
    shop = matches[0] ?? null;
  }

  if (!shop) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Shop not found');
  }
  if (!includeUnpublished && shop.status && !PUBLIC_VISIBLE_STATUSES.includes(shop.status)) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Shop not found');
  }

  const mall = shop.mallId ? await MallModel.findById(shop.mallId) : null;
  if (!includeUnpublished && mall?.status && !PUBLIC_VISIBLE_STATUSES.includes(mall.status)) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Shop not found');
  }

  let parentTimezone: string | undefined;
  if (mall?.cityId) {
    const city = await CityModel.findById(mall.cityId).select('isActive timezone').lean();
    if (!includeUnpublished && city && city.isActive === false) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Shop not found');
    }
    parentTimezone = city?.timezone;
  }

  const brand = shop.brandId ? await BrandModel.findById(shop.brandId) : null;
  const shopDto = shop.toJSON() as unknown as ShopDTO;
  const mallDto = mall ? (mall.toJSON() as unknown as MallDTO) : undefined;
  const brandDto = brand ? (brand.toJSON() as unknown as BrandDTO) : undefined;
  const directionsUrl = resolveMallDirectionsUrl(mallDto);
  const openingStatus = evaluateOpeningStatus({
    now: parseEvalDate(options.at),
    timezone: parentTimezone,
    entityStatus: shopDto.status,
    mallStatus: mallDto?.status,
    closureReason: shopDto.closureReason ?? mallDto?.closureReason,
    hoursMode: shopDto.hoursMode,
    outletWeeklyHours: shopDto.openingHours,
    outletExceptions: shopDto.exceptions,
    mallWeeklyHours: mallDto?.openingHours,
    mallExceptions: mallDto?.exceptions,
  });

  return {
    shop: { ...shopDto, openingStatus },
    ...(mallDto ? { mall: mallDto } : {}),
    ...(brandDto ? { brand: brandDto } : {}),
    ...(directionsUrl ? { directionsUrl } : {}),
  };
}

async function assertShopUniqueness(
  mallId: Types.ObjectId,
  slug?: string,
  externalKey?: string,
  excludeShopId?: Types.ObjectId,
): Promise<void> {
  const exclusion = excludeShopId ? { _id: { $ne: excludeShopId } } : {};

  if (slug) {
    const slugConflict = await ShopModel.findOne({
      ...exclusion,
      mallId,
      slug,
    });
    if (slugConflict) {
      throw new ApiError(
        httpStatus.CONFLICT,
        `Shop slug "${slug}" already exists in this mall`,
      );
    }
  }

  if (externalKey) {
    const keyConflict = await ShopModel.findOne({
      ...exclusion,
      mallId,
      externalKey,
    });
    if (keyConflict) {
      throw new ApiError(
        httpStatus.CONFLICT,
        `externalKey "${externalKey}" already exists in this mall`,
      );
    }
  }
}

export async function createShopRecord(input: CreateShopDTO): Promise<ShopDocument> {
  const { mall, cityName } = await resolveMallReference({
    mallId: input.mallId,
    mallName: input.mallName,
    city: input.city,
  });

  if (input.floorCodes && input.floorCodes.length > 0) {
    validateFloorCodesAgainstMall(input.floorCodes, mall);
  }

  const [brandObjectId, offerings] = await Promise.all([
    resolveBrandObjectId(input.brandId),
    resolveOfferings(input.offerings),
  ]);

  const doc = new ShopModel({
    ...input,
    mallId: mall._id as Types.ObjectId,
    mallName: mall.name,
    city: cityName,
    brandId: brandObjectId,
    offerings,
    shopType: input.shopType || offerings[0]?.categoryName || 'General',
    floorNo: input.floorNo || input.floorCodes?.[0] || 'G',
    shopImg: input.shopImg || input.images?.[0] || 'assets/images/m1.jpg',
  });

  await doc.validate();
  await assertShopUniqueness(mall._id as Types.ObjectId, doc.slug, doc.externalKey);

  return doc.save();
}

export interface ShopUpdateOutcome {
  shop: ShopDocument;
  derivedAction: 'UPDATE' | 'MOVE' | 'TEMP_CLOSE' | 'REOPEN' | 'PUBLISH';
}

export async function updateShopWithDiff(
  shopId: string,
  input: UpdateShopDTO,
): Promise<ShopUpdateOutcome> {
  const objectId = toObjectId(shopId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid shopId format');
  }

  const existing = await ShopModel.findById(objectId);
  if (!existing) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Shop not found');
  }

  const prevStatus = existing.status;
  const prevMallId = existing.mallId ? String(existing.mallId) : '';
  const prevFloors = [...(existing.floorCodes || [])].sort().join(',');

  let targetMall: MallDocument | null = null;
  if (input.mallId || input.mallName) {
    const resolved = await resolveMallReference({
      mallId: input.mallId,
      mallName: input.mallName,
      city: input.city,
    });
    targetMall = resolved.mall;
    existing.mallId = targetMall._id as Types.ObjectId;
    existing.mallName = targetMall.name;
    existing.city = resolved.cityName;
  } else if (existing.mallId) {
    targetMall = await MallModel.findById(existing.mallId);
  }

  if (input.floorCodes !== undefined && targetMall) {
    existing.floorCodes = validateFloorCodesAgainstMall(input.floorCodes, targetMall);
  } else if (input.floorCodes !== undefined) {
    existing.floorCodes = input.floorCodes;
  } else if (input.mallId && targetMall && existing.floorCodes?.length) {
    validateFloorCodesAgainstMall(existing.floorCodes, targetMall);
  }

  if (input.brandId === null || input.brandId === '') {
    existing.brandId = undefined;
  } else if (input.brandId !== undefined) {
    existing.brandId = await resolveBrandObjectId(input.brandId);
  }

  if (input.offerings !== undefined) {
    existing.offerings = await resolveOfferings(input.offerings);
  }

  if (input.name !== undefined) existing.name = input.name;
  if (input.slug !== undefined) existing.slug = input.slug;
  if (input.externalKey === null || input.externalKey === '') {
    existing.externalKey = undefined;
  } else if (input.externalKey !== undefined) {
    existing.externalKey = input.externalKey;
  }
  if (input.shopNumber === null) {
    existing.shopNumber = undefined;
  } else if (input.shopNumber !== undefined) {
    existing.shopNumber = input.shopNumber;
  }
  if (input.zone === null) {
    existing.zone = undefined;
  } else if (input.zone !== undefined) {
    existing.zone = input.zone;
  }
  if (input.description !== undefined) existing.description = input.description;
  if (input.shopType !== undefined) existing.shopType = input.shopType;
  if (input.cuisineIds !== undefined) existing.cuisineIds = input.cuisineIds;
  if (input.floorNo !== undefined) existing.floorNo = input.floorNo;
  if (input.shopImg !== undefined) existing.shopImg = input.shopImg;
  if (input.images !== undefined) existing.images = input.images;
  if (input.address === null) {
    existing.address = undefined;
  } else if (input.address !== undefined) {
    existing.address = input.address;
  }
  if (input.contactNumber === null) {
    existing.contactNumber = undefined;
  } else if (input.contactNumber !== undefined) {
    existing.contactNumber = input.contactNumber;
  }
  if (input.contact !== undefined) existing.contact = input.contact;
  if (input.verification !== undefined) existing.verification = input.verification;
  if (input.closureReason === null || input.closureReason === '') {
    existing.closureReason = undefined;
  } else if (input.closureReason !== undefined) {
    existing.closureReason = input.closureReason;
  }
  if (input.reopenAt === null || input.reopenAt === '') {
    existing.reopenAt = undefined;
  } else if (input.reopenAt !== undefined) {
    existing.reopenAt = input.reopenAt;
  }
  if (input.hoursMode !== undefined) {
    existing.hoursMode = input.hoursMode;
  }
  if (input.openingHours !== undefined) {
    existing.openingHours = input.openingHours;
  }
  if (input.exceptions !== undefined) {
    existing.exceptions = input.exceptions;
  }

  if (input.status !== undefined && input.status !== existing.status) {
    if (input.status === CATALOG_STATUSES.ARCHIVED) {
      existing.previousStatus = existing.status;
    } else if (existing.status === CATALOG_STATUSES.ARCHIVED) {
      existing.previousStatus = undefined;
    }
    if (input.status === CATALOG_STATUSES.ACTIVE) {
      if (input.closureReason === undefined) existing.closureReason = undefined;
      if (input.reopenAt === undefined) existing.reopenAt = undefined;
      if (prevStatus === CATALOG_STATUSES.DRAFT) {
        const hasFloors = Boolean((existing.floorCodes && existing.floorCodes.length > 0) || existing.floorNo?.trim());
        const hasCategories = Boolean((existing.offerings && existing.offerings.length > 0) || existing.shopType?.trim());
        if (!hasFloors || !hasCategories || !existing.description?.trim()) {
          throw new ApiError(
            httpStatus.BAD_REQUEST,
            'Cannot publish draft outlet without floor codes, offerings/category, and description',
          );
        }
      }
    }
    existing.status = input.status;
  }

  await existing.validate();
  if (existing.mallId) {
    await assertShopUniqueness(
      existing.mallId,
      existing.slug,
      existing.externalKey,
      existing._id as Types.ObjectId,
    );
  }

  const saved = await existing.save();
  const nextMallId = saved.mallId ? String(saved.mallId) : '';
  const nextFloors = [...(saved.floorCodes || [])].sort().join(',');

  let derivedAction: ShopUpdateOutcome['derivedAction'] = 'UPDATE';
  if (
    saved.status === CATALOG_STATUSES.TEMPORARILY_CLOSED &&
    prevStatus !== CATALOG_STATUSES.TEMPORARILY_CLOSED
  ) {
    derivedAction = 'TEMP_CLOSE';
  } else if (
    prevStatus === CATALOG_STATUSES.TEMPORARILY_CLOSED &&
    saved.status === CATALOG_STATUSES.ACTIVE
  ) {
    derivedAction = 'REOPEN';
  } else if (prevStatus === CATALOG_STATUSES.DRAFT && saved.status === CATALOG_STATUSES.ACTIVE) {
    derivedAction = 'PUBLISH';
  } else if (nextMallId !== prevMallId || nextFloors !== prevFloors) {
    derivedAction = 'MOVE';
  }

  return { shop: saved, derivedAction };
}

export async function updateShopRecord(
  shopId: string,
  input: UpdateShopDTO,
): Promise<ShopDocument> {
  const { shop } = await updateShopWithDiff(shopId, input);
  return shop;
}

export async function archiveShopRecord(shopId: string): Promise<ShopDocument> {
  const objectId = toObjectId(shopId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid shopId format');
  }

  const existing = await ShopModel.findById(objectId);
  if (!existing) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Shop not found');
  }

  if (existing.status !== CATALOG_STATUSES.ARCHIVED) {
    existing.previousStatus = existing.status ?? CATALOG_STATUSES.ACTIVE;
    existing.status = CATALOG_STATUSES.ARCHIVED;
  }

  return existing.save();
}

export async function restoreShopRecord(shopId: string): Promise<ShopDocument> {
  const objectId = toObjectId(shopId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid shopId format');
  }

  const existing = await ShopModel.findById(objectId);
  if (!existing) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Shop not found');
  }

  if (existing.mallId) {
    const parentMall = await MallModel.findById(existing.mallId);
    if (!parentMall || (parentMall.status && !PUBLIC_VISIBLE_STATUSES.includes(parentMall.status))) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'Cannot restore shop while its parent mall is unpublished or missing',
      );
    }
    if (parentMall.cityId) {
      const parentCity = await CityModel.findById(parentMall.cityId).select('isActive').lean();
      if (parentCity && parentCity.isActive === false) {
        throw new ApiError(
          httpStatus.CONFLICT,
          'Cannot restore shop while its parent city is inactive',
        );
      }
    }
  }

  existing.status =
    existing.previousStatus && existing.previousStatus !== CATALOG_STATUSES.ARCHIVED
      ? existing.previousStatus
      : CATALOG_STATUSES.ACTIVE;
  existing.previousStatus = undefined;

  return existing.save();
}
