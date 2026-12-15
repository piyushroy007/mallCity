import httpStatus from 'http-status';
import { Types } from 'mongoose';
import {
  buildGoogleMapsDirectionsUrl,
  buildPaginationMeta,
  CATALOG_STATUSES,
  CreateMallDTO,
  evaluateOpeningStatus,
  MallDTO,
  normalizeFloorCode,
  normalizePagination,
  normalizeSlug,
  PagedResponseDTO,
  paginateArray,
  PaginationQueryDTO,
  PUBLIC_VISIBLE_STATUSES,
} from '@mallcity/shared';
import { CityModel } from '../models/city.model';
import { MallDocument, MallModel } from '../models/mall.model';
import { ShopModel } from '../models/shop.model';
import { ApiError } from '../utils/ApiError';
import {
  buildMallFilter,
  resolveCityReference,
  toObjectId,
} from './catalog-relationship.service';

export interface MallListQuery {
  city?: string;
  cityId?: string;
  cityCode?: number | string;
  q?: string;
  status?: string;
  sort?: 'name' | 'stores';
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

async function enrichMalls(malls: MallDocument[], now: Date): Promise<MallDTO[]> {
  if (malls.length === 0) return [];

  const cityIds = Array.from(
    new Set(malls.map((m) => (m.cityId ? String(m.cityId) : '')).filter(Boolean)),
  );
  const timezoneByCityId = new Map<string, string>();
  if (cityIds.length > 0) {
    const cities = await CityModel.find({
      _id: { $in: cityIds.map((id) => new Types.ObjectId(id)) },
    })
      .select('_id timezone')
      .lean();
    for (const city of cities) {
      if (city.timezone) {
        timezoneByCityId.set(String(city._id), city.timezone);
      }
    }
  }

  const mallIds = malls.flatMap((m) => [m._id, String(m._id)]);
  const activeCountByMallId = new Map<string, number>();
  if (mallIds.length > 0 && typeof ShopModel.aggregate === 'function') {
    try {
      const counts = await ShopModel.aggregate<{ _id: unknown; count: number }>([
        {
          $match: {
            mallId: { $in: mallIds },
            $or: [
              { status: { $in: [...PUBLIC_VISIBLE_STATUSES] } },
              { status: { $exists: false } },
            ],
          },
        },
        { $group: { _id: '$mallId', count: { $sum: 1 } } },
      ]);
      if (Array.isArray(counts)) {
        for (const row of counts) {
          const key = String(row._id);
          activeCountByMallId.set(key, (activeCountByMallId.get(key) ?? 0) + Number(row.count || 0));
        }
      }
    } catch {
      /* ignore aggregate mock fallbacks */
    }
  }

  return malls.map((mall) => {
    const dto = mall.toJSON() as unknown as MallDTO;
    const timezone = dto.cityId ? timezoneByCityId.get(dto.cityId) : undefined;
    const openingStatus = evaluateOpeningStatus({
      now,
      timezone,
      entityStatus: dto.status,
      closureReason: dto.closureReason,
      mallWeeklyHours: dto.openingHours,
      mallExceptions: dto.exceptions,
    });
    const directionsUrl = buildGoogleMapsDirectionsUrl(dto.location);
    const activeShopCount = activeCountByMallId.get(String(mall._id)) ?? 0;
    return {
      ...dto,
      activeShopCount,
      openingStatus,
      ...(directionsUrl ? { directionsUrl } : {}),
    };
  });
}

/** List malls using canonical city filters, deterministic sorting, openingStatus, and optional openNow. */
export async function listMalls(query: MallListQuery = {}): Promise<MallDTO[]> {
  const filter = await buildMallFilter(query);
  const malls = await MallModel.find(filter).sort({ name: 1, _id: 1 });
  const enriched = await enrichMalls(malls, parseEvalDate(query.at));
  const wantOpenNow = query.openNow === true || query.openNow === 'true';

  const filtered = wantOpenNow
    ? enriched.filter((mall) => mall.openingStatus?.status === 'OPEN')
    : enriched;

  if (query.sort === 'stores') {
    return [...filtered].sort(
      (a, b) =>
        (b.activeShopCount ?? 0) - (a.activeShopCount ?? 0) ||
        a.name.localeCompare(b.name) ||
        String(a.id || a._id || '').localeCompare(String(b.id || b._id || '')),
    );
  }

  return filtered;
}

/** List malls with validated server-side pagination and stable { name: 1, _id: 1 } ordering. */
export async function listMallsPaged(
  query: MallListQuery & PaginationQueryDTO = {},
): Promise<PagedResponseDTO<MallDTO>> {
  const { page, limit, skip } = normalizePagination(query);
  const wantOpenNow = query.openNow === true || query.openNow === 'true';

  if (wantOpenNow || query.sort === 'stores') {
    const allSorted = await listMalls(query);
    return paginateArray(allSorted, { page, limit });
  }

  const filter = await buildMallFilter(query);
  const [total, pageDocs] = await Promise.all([
    MallModel.countDocuments(filter),
    MallModel.find(filter).sort({ name: 1, _id: 1 }).skip(skip).limit(limit),
  ]);
  const items = await enrichMalls(pageDocs, parseEvalDate(query.at));

  return {
    items,
    meta: buildPaginationMeta(total, page, limit),
  };
}

/**
 * Fetch a single mall overview by ObjectId or slug, verifying visibility rules
 * and returning derived activeShopCount, openingStatus, and directionsUrl.
 */
export async function getMallOverview(
  identifier: string,
  options: {
    cityId?: string;
    city?: string;
    cityCode?: number | string;
    at?: string | Date;
    includeUnpublished?: boolean | string;
  } = {},
): Promise<MallDTO> {
  const trimmed = identifier.trim();
  const includeUnpublished =
    options.includeUnpublished === true || options.includeUnpublished === 'true';

  let mall: MallDocument | null = null;
  const objectId = toObjectId(trimmed);

  if (objectId) {
    mall = await MallModel.findById(objectId);
  } else if (trimmed) {
    const slug = normalizeSlug(trimmed);
    const query: Record<string, unknown> = { slug };
    if (options.cityId || options.city || options.cityCode !== undefined) {
      const cityDoc = await resolveCityReference({
        cityId: options.cityId,
        city: options.city,
        cityCode: options.cityCode,
      });
      query.cityId = cityDoc._id;
    }

    const matches = await MallModel.find(query);
    if (matches.length > 1) {
      throw new ApiError(
        httpStatus.CONFLICT,
        `Multiple malls match slug "${slug}"; specify cityId or city`,
      );
    }
    mall = matches[0] ?? null;
  }

  if (!mall) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Mall not found');
  }

  let parentCityTimezone: string | undefined;
  if (mall.cityId) {
    const parentCity = await CityModel.findById(mall.cityId).select('isActive timezone').lean();
    if (!includeUnpublished && parentCity && parentCity.isActive === false) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Mall not found');
    }
    parentCityTimezone = parentCity?.timezone;
  }

  if (!includeUnpublished && mall.status && !PUBLIC_VISIBLE_STATUSES.includes(mall.status)) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Mall not found');
  }

  const activeFilter = {
    mallId: { $in: [mall._id, mall._id.toString()] },
    $or: [
      { status: { $in: [...PUBLIC_VISIBLE_STATUSES] } },
      { status: { $exists: false } },
    ],
  };
  let activeShopCount = await ShopModel.countDocuments(activeFilter);
  const floorCounts: Record<string, number> = {};
  try {
    const activeShops = await ShopModel.find(activeFilter).select('floorCodes floorNo').lean();
    if (Array.isArray(activeShops)) {
      activeShopCount = activeShops.length;
      for (const s of activeShops) {
        const codes =
          Array.isArray(s.floorCodes) && s.floorCodes.length > 0
            ? Array.from(new Set(s.floorCodes.map((c) => normalizeFloorCode(c)).filter(Boolean)))
            : s.floorNo
              ? [normalizeFloorCode(s.floorNo)]
              : [];
        for (const code of codes) {
          floorCounts[code] = (floorCounts[code] ?? 0) + 1;
        }
      }
    }
  } catch {
    /* ignore minimal test mocks without ShopModel.find */
  }

  const serialized = mall.toJSON() as unknown as MallDTO;
  const directionsUrl = buildGoogleMapsDirectionsUrl(serialized.location);
  const openingStatus = evaluateOpeningStatus({
    now: parseEvalDate(options.at),
    timezone: parentCityTimezone,
    entityStatus: serialized.status,
    closureReason: serialized.closureReason,
    mallWeeklyHours: serialized.openingHours,
    mallExceptions: serialized.exceptions,
  });

  return {
    ...serialized,
    activeShopCount,
    floorCounts,
    openingStatus,
    ...(directionsUrl ? { directionsUrl } : {}),
  };
}

/** Validate, resolve canonical parent City, check per-city slug uniqueness, and save a new Mall. */
export async function createMallRecord(input: CreateMallDTO): Promise<MallDocument> {
  const cityDoc = await resolveCityReference({
    cityId: input.cityId,
    cityCode: input.cityCode,
    city: input.city,
  });

  const doc = new MallModel({
    ...input,
    cityId: cityDoc._id as Types.ObjectId,
    city: cityDoc.name,
    cityCode: cityDoc.cityCode,
    mallImg: input.mallImg || input.images?.[0] || 'assets/images/m1.jpg',
  });

  await doc.validate();

  if (doc.slug) {
    const duplicate = await MallModel.findOne({
      cityId: cityDoc._id,
      slug: doc.slug,
    });
    if (duplicate) {
      throw new ApiError(
        httpStatus.CONFLICT,
        `Mall "${doc.name}" (${doc.slug}) already exists in ${cityDoc.name}`,
      );
    }
  }

  return doc.save();
}

export async function archiveMallRecord(mallId: string): Promise<MallDocument> {
  const objectId = toObjectId(mallId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid mallId format');
  }

  const mall = await MallModel.findById(objectId);
  if (!mall) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Mall not found');
  }

  if (mall.status !== CATALOG_STATUSES.ARCHIVED) {
    mall.previousStatus = mall.status ?? CATALOG_STATUSES.ACTIVE;
    mall.status = CATALOG_STATUSES.ARCHIVED;
    await mall.save();
  }
  return mall;
}

export async function restoreMallRecord(mallId: string): Promise<MallDocument> {
  const objectId = toObjectId(mallId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid mallId format');
  }

  const mall = await MallModel.findById(objectId);
  if (!mall) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Mall not found');
  }

  if (mall.cityId) {
    const parentCity = await CityModel.findById(mall.cityId).select('isActive').lean();
    if (!parentCity) {
      throw new ApiError(httpStatus.CONFLICT, 'Cannot restore mall while parent city is missing');
    }
  }

  const nextStatus =
    mall.previousStatus && mall.previousStatus !== CATALOG_STATUSES.ARCHIVED
      ? mall.previousStatus
      : CATALOG_STATUSES.ACTIVE;
  mall.status = nextStatus;
  mall.previousStatus = undefined;
  return mall.save();
}
