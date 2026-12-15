import httpStatus from 'http-status';
import { Types } from 'mongoose';
import {
  BrandBranchDTO,
  BrandDTO,
  buildGoogleMapsDirectionsUrl,
  CityBrandBranchesResponseDTO,
  CityDTO,
  CreateBrandDTO,
  evaluateOpeningStatus,
  normalizeCityText,
  normalizeSlug,
  PUBLIC_VISIBLE_STATUSES,
  ShopDTO,
  UpdateBrandDTO,
} from '@mallcity/shared';
import { BrandDocument, BrandModel } from '../models/brand.model';
import { CategoryModel } from '../models/category.model';
import { MallModel } from '../models/mall.model';
import { ShopModel } from '../models/shop.model';
import { ApiError } from '../utils/ApiError';
import {
  escapeRegex,
  resolveCityReference,
  toObjectId,
} from './catalog-relationship.service';

export interface BrandListQuery {
  q?: string;
  includeInactive?: boolean | string;
}

export function buildBrandListFilter(query: BrandListQuery = {}): Record<string, unknown> {
  const clauses: Record<string, unknown>[] = [];
  const includeInactive =
    query.includeInactive === true || query.includeInactive === 'true';

  if (!includeInactive) {
    clauses.push({ isActive: { $ne: false } });
  }

  if (query.q && query.q.trim()) {
    const raw = query.q.trim();
    const norm = normalizeCityText(raw);
    const slugQuery = normalizeSlug(raw);
    const prefixRegex = new RegExp(`^${escapeRegex(norm)}`);
    const containsRegex = new RegExp(escapeRegex(raw), 'i');

    const branches: Record<string, unknown>[] = [
      { normalizedAliases: prefixRegex },
      { name: containsRegex },
    ];
    if (slugQuery) {
      branches.push({ slug: new RegExp(`^${escapeRegex(slugQuery)}`) });
    }
    clauses.push({ $or: branches });
  }

  if (clauses.length === 0) return {};
  return clauses.length === 1 ? clauses[0] : { $and: clauses };
}

export async function listBrands(query: BrandListQuery = {}): Promise<BrandDocument[]> {
  return BrandModel.find(buildBrandListFilter(query)).sort({ name: 1, _id: 1 });
}

export async function findBrandByIdentifier(
  identifier: string,
  options: { includeInactive?: boolean } = {},
): Promise<BrandDocument> {
  const trimmed = identifier.trim();
  const objectId = toObjectId(trimmed);

  let brand: BrandDocument | null = null;
  if (objectId) {
    brand = await BrandModel.findById(objectId);
  } else if (trimmed) {
    const slug = normalizeSlug(trimmed);
    const norm = normalizeCityText(trimmed);
    brand = await BrandModel.findOne({
      $or: [
        ...(slug ? [{ slug }] : []),
        { normalizedAliases: norm },
      ],
    });
  }

  if (!brand || (!options.includeInactive && brand.isActive === false)) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Brand not found');
  }
  return brand;
}

async function resolveDefaultCategoryObjectIds(
  categoryIds?: string[],
): Promise<Types.ObjectId[]> {
  if (!categoryIds || categoryIds.length === 0) return [];

  const uniqueObjectIds: Types.ObjectId[] = [];
  const seen = new Set<string>();

  for (const raw of categoryIds) {
    const objectId = toObjectId(raw);
    if (!objectId) {
      throw new ApiError(httpStatus.BAD_REQUEST, `Invalid categoryId "${raw}"`);
    }
    const key = objectId.toHexString();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueObjectIds.push(objectId);
    }
  }

  const found = await CategoryModel.find({
    _id: { $in: uniqueObjectIds },
    isActive: { $ne: false },
  })
    .select('_id')
    .lean();

  if (found.length !== uniqueObjectIds.length) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      'One or more referenced defaultCategoryIds were not found or are inactive',
    );
  }

  return uniqueObjectIds;
}

export async function createBrandRecord(input: CreateBrandDTO): Promise<BrandDocument> {
  const categoryIds = await resolveDefaultCategoryObjectIds(input.defaultCategoryIds);

  const doc = new BrandModel({
    ...input,
    defaultCategoryIds: categoryIds,
  });
  await doc.validate();

  const duplicate = await BrandModel.findOne({ slug: doc.slug });
  if (duplicate) {
    throw new ApiError(httpStatus.CONFLICT, `Brand slug "${doc.slug}" already exists`);
  }

  return doc.save();
}

export async function updateBrandRecord(
  brandId: string,
  input: UpdateBrandDTO,
): Promise<BrandDocument> {
  const objectId = toObjectId(brandId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid brandId format');
  }

  const existing = await BrandModel.findById(objectId);
  if (!existing) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Brand not found');
  }

  if (input.name !== undefined) existing.name = input.name;
  if (input.slug !== undefined) existing.slug = input.slug;
  if (input.aliases !== undefined) existing.aliases = input.aliases;
  if (input.logo === null) {
    existing.logo = undefined;
  } else if (input.logo !== undefined) {
    existing.logo = input.logo;
  }
  if (input.description === null) {
    existing.description = undefined;
  } else if (input.description !== undefined) {
    existing.description = input.description;
  }
  if (input.website === null) {
    existing.website = undefined;
  } else if (input.website !== undefined) {
    existing.website = input.website;
  }
  if (input.defaultCategoryIds !== undefined) {
    existing.defaultCategoryIds = await resolveDefaultCategoryObjectIds(input.defaultCategoryIds);
  }
  if (input.isActive !== undefined) {
    existing.isActive = input.isActive;
  }

  await existing.validate();

  const duplicateSlug = await BrandModel.findOne({
    _id: { $ne: existing._id },
    slug: existing.slug,
  });
  if (duplicateSlug) {
    throw new ApiError(httpStatus.CONFLICT, `Brand slug "${existing.slug}" already exists`);
  }

  return existing.save();
}

export async function archiveBrandRecord(brandId: string): Promise<BrandDocument> {
  return updateBrandRecord(brandId, { isActive: false });
}

export async function restoreBrandRecord(brandId: string): Promise<BrandDocument> {
  return updateBrandRecord(brandId, { isActive: true });
}

/**
 * List visible branches of a Brand across visible malls within a specific active City,
 * returning mall destination metadata and Google Maps directions links.
 */
export async function listBrandBranchesInCity(
  cityIdentifier: string,
  brandIdentifier: string,
): Promise<CityBrandBranchesResponseDTO> {
  const trimmedCity = cityIdentifier.trim();
  const cityDoc = /^[0-9a-fA-F]{24}$/.test(trimmedCity)
    ? await resolveCityReference({ cityId: trimmedCity })
    : !Number.isNaN(Number(trimmedCity))
      ? await resolveCityReference({ cityCode: Number(trimmedCity) })
      : await resolveCityReference({ city: trimmedCity });

  if (cityDoc.isActive === false) {
    throw new ApiError(httpStatus.NOT_FOUND, 'City not found');
  }

  const brandDoc = await findBrandByIdentifier(brandIdentifier);

  const visibleMalls = await MallModel.find({
    cityId: cityDoc._id,
    $or: [
      { status: { $in: [...PUBLIC_VISIBLE_STATUSES] } },
      { status: { $exists: false } },
    ],
  }).sort({ name: 1, _id: 1 });

  if (visibleMalls.length === 0) {
    return {
      city: cityDoc.toJSON() as unknown as CityDTO,
      brand: brandDoc.toJSON() as unknown as BrandDTO,
      branches: [],
    };
  }

  const mallById = new Map(visibleMalls.map((m) => [String(m._id), m]));
  const mallRefs = visibleMalls.flatMap((m) => [m._id, String(m._id)]);
  const brandIdStr = brandDoc.id || String(brandDoc._id);
  const namePatterns = Array.from(
    new Set([brandDoc.name, ...(brandDoc.aliases ?? [])].filter(Boolean)),
  ).map((term) => new RegExp(`^${escapeRegex(term)}$`, 'i'));

  const shops = await ShopModel.find(
    {
      $and: [
        { mallId: { $in: mallRefs } },
        {
          $or: [
            { status: { $in: [...PUBLIC_VISIBLE_STATUSES] } },
            { status: { $exists: false } },
          ],
        },
        {
          $or: [
            { brandId: { $in: [brandDoc._id, brandIdStr] } },
            {
              $and: [
                { $or: [{ brandId: null }, { brandId: { $exists: false } }] },
                { name: { $in: namePatterns } },
              ],
            },
          ],
        },
      ],
    },
    null,
    { strict: false } as Record<string, unknown>,
  ).sort({ name: 1, _id: 1 });

  const branches: BrandBranchDTO[] = [];
  for (const shop of shops) {
    const mall = mallById.get(String(shop.mallId));
    if (!mall) continue;
    const shopDto = shop.toJSON() as unknown as ShopDTO;
    const mallDto = mall.toJSON() as unknown as {
      id?: string;
      name: string;
      slug?: string;
      address: string;
      status?: BrandBranchDTO['mall']['status'];
      openingHours?: ShopDTO['openingHours'];
      exceptions?: ShopDTO['exceptions'];
      closureReason?: string;
      location?: Parameters<typeof buildGoogleMapsDirectionsUrl>[0];
    };
    const directionsUrl = buildGoogleMapsDirectionsUrl(mallDto.location);
    const openingStatus = evaluateOpeningStatus({
      now: new Date(),
      timezone: cityDoc.timezone,
      entityStatus: shopDto.status,
      mallStatus: mallDto.status,
      closureReason: shopDto.closureReason ?? mallDto.closureReason,
      hoursMode: shopDto.hoursMode,
      outletWeeklyHours: shopDto.openingHours,
      outletExceptions: shopDto.exceptions,
      mallWeeklyHours: mallDto.openingHours,
      mallExceptions: mallDto.exceptions,
    });

    branches.push({
      shop: { ...shopDto, openingStatus },
      mall: {
        id: mallDto.id,
        name: mallDto.name,
        slug: mallDto.slug,
        address: mallDto.address,
        status: mallDto.status,
        ...(directionsUrl ? { directionsUrl } : {}),
      },
    });
  }

  branches.sort((a, b) =>
    a.mall.name !== b.mall.name
      ? a.mall.name.localeCompare(b.mall.name)
      : a.shop.name.localeCompare(b.shop.name),
  );

  return {
    city: cityDoc.toJSON() as unknown as CityDTO,
    brand: brandDoc.toJSON() as unknown as BrandDTO,
    branches,
  };
}
