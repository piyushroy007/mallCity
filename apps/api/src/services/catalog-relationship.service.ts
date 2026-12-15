import httpStatus from 'http-status';
import { Types } from 'mongoose';
import {
  CATALOG_STATUSES,
  CatalogAddressDTO,
  CatalogContactDTO,
  CatalogCoverage,
  CatalogStatus,
  CatalogVerificationDTO,
  DatedExceptionDTO,
  GeoPointDTO,
  MallFloorDTO,
  normalizeAndSortFloors,
  normalizeCityText,
  normalizeFloorCode,
  normalizeSlug,
  PUBLIC_VISIBLE_STATUSES,
  VenueType,
  WeekdayScheduleDTO,
} from '@mallcity/shared';
import { CityDocument, CityModel } from '../models/city.model';
import { MallDocument, MallModel } from '../models/mall.model';
import { ShopModel } from '../models/shop.model';
import { ApiError } from '../utils/ApiError';

export interface CityRefInput {
  cityId?: string;
  cityCode?: number | string;
  city?: string;
}

export interface MallRefInput extends CityRefInput {
  mallId?: string;
  mallName?: string;
}

export interface CityUpdateInput {
  name?: string;
  displayName?: string;
  aliases?: string[];
  slug?: string;
  cityCode?: number;
  state?: string;
  countryCode?: string;
  timezone?: string;
  center?: GeoPointDTO | null;
  isActive?: boolean;
}

export interface MallUpdateInput {
  name?: string;
  slug?: string;
  cityId?: string;
  city?: string;
  cityCode?: number;
  description?: string;
  noOffloor?: number;
  floors?: MallFloorDTO[];
  address?: string;
  addressDetails?: CatalogAddressDTO;
  location?: GeoPointDTO | null;
  contact?: CatalogContactDTO;
  website?: string;
  mallImg?: string;
  images?: string[];
  venueType?: VenueType;
  facilities?: string[];
  status?: CatalogStatus;
  closureReason?: string | null;
  reopenAt?: Date | string | null;
  verification?: CatalogVerificationDTO;
  coverage?: CatalogCoverage;
  openingHours?: WeekdayScheduleDTO[];
  exceptions?: DatedExceptionDTO[];
}

/** Escape regex metacharacters before building case-insensitive MongoDB patterns. */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Build an exact case-insensitive regex for a trimmed label. */
export function exactCaseInsensitiveRegex(value: string): RegExp {
  return new RegExp(`^${escapeRegex(value.trim())}$`, 'i');
}

/** Convert a valid 24-character hex string or ObjectId into a Types.ObjectId. */
export function toObjectId(value: unknown): Types.ObjectId | null {
  if (value instanceof Types.ObjectId) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^[0-9a-fA-F]{24}$/.test(trimmed)) {
      return new Types.ObjectId(trimmed);
    }
  }
  return null;
}

function parseOptionalCityCode(value: number | string | undefined): number | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/**
 * Resolve a canonical City document from cityId, cityCode, and/or city name.
 * Rejects malformed IDs, missing parents, and conflicting or ambiguous references.
 */
export async function resolveCityReference(input: CityRefInput): Promise<CityDocument> {
  const cityId = typeof input.cityId === 'string' ? input.cityId.trim() : '';
  const cityName = typeof input.city === 'string' ? input.city.trim() : '';
  const cityCode = parseOptionalCityCode(input.cityCode);

  if (cityId) {
    const objectId = toObjectId(cityId);
    if (!objectId) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid cityId format');
    }
    const cityDoc = await CityModel.findById(objectId);
    if (!cityDoc) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Referenced city not found');
    }
    if (cityCode !== undefined && cityDoc.cityCode !== cityCode) {
      throw new ApiError(httpStatus.CONFLICT, 'cityCode does not match referenced cityId');
    }
    if (cityName && cityDoc.name.trim().toLowerCase() !== cityName.toLowerCase()) {
      throw new ApiError(httpStatus.CONFLICT, 'city name does not match referenced cityId');
    }
    return cityDoc;
  }

  if (cityCode === undefined && !cityName) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Provide cityId, cityCode, or city name');
  }

  const byCode = cityCode !== undefined ? await CityModel.findOne({ cityCode }) : null;
  const normalizedName = cityName ? normalizeCityText(cityName) : '';
  const slugName = cityName ? normalizeSlug(cityName) : '';
  const byName = cityName
    ? await CityModel.find({
        $or: [
          { name: exactCaseInsensitiveRegex(cityName) },
          { displayName: exactCaseInsensitiveRegex(cityName) },
          ...(slugName ? [{ slug: slugName }] : []),
          { normalizedAliases: normalizedName },
        ],
      })
    : [];

  if (byCode) {
    if (
      cityName &&
      !(byCode.normalizedAliases ?? []).includes(normalizedName) &&
      byCode.name.trim().toLowerCase() !== cityName.toLowerCase() &&
      byCode.displayName?.trim().toLowerCase() !== cityName.toLowerCase()
    ) {
      throw new ApiError(httpStatus.CONFLICT, 'cityCode and city name refer to different cities');
    }
    return byCode;
  }

  if (cityCode !== undefined && byName.length > 0) {
    throw new ApiError(httpStatus.CONFLICT, 'cityCode does not match any existing city for that name');
  }

  if (byName.length > 1) {
    throw new ApiError(
      httpStatus.CONFLICT,
      `Multiple cities match "${cityName}"; specify cityId or cityCode`,
    );
  }

  if (byName.length === 1) {
    return byName[0];
  }

  throw new ApiError(httpStatus.NOT_FOUND, 'Referenced city not found');
}

/**
 * Resolve a canonical Mall document from mallId or (mallName + optional city qualifier).
 * Returns the Mall and its canonical City display name.
 */
export async function resolveMallReference(
  input: MallRefInput,
): Promise<{ mall: MallDocument; cityName: string }> {
  const mallId = typeof input.mallId === 'string' ? input.mallId.trim() : '';
  const mallName = typeof input.mallName === 'string' ? input.mallName.trim() : '';
  const hasCityQualifier = Boolean(
    (typeof input.cityId === 'string' && input.cityId.trim()) ||
      parseOptionalCityCode(input.cityCode) !== undefined ||
      (typeof input.city === 'string' && input.city.trim()),
  );

  if (mallId) {
    const objectId = toObjectId(mallId);
    if (!objectId) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid mallId format');
    }
    const mall = await MallModel.findById(objectId);
    if (!mall) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Referenced mall not found');
    }

    const parentCity = mall.cityId ? await CityModel.findById(mall.cityId) : null;
    const canonicalCityName = parentCity?.name ?? mall.city;

    if (mallName && mall.name.trim().toLowerCase() !== mallName.toLowerCase()) {
      throw new ApiError(httpStatus.CONFLICT, 'mallName does not match referenced mallId');
    }
    if (hasCityQualifier) {
      const qualifiedCity = await resolveCityReference(input);
      if (mall.cityId ? !mall.cityId.equals(qualifiedCity._id) : canonicalCityName.toLowerCase() !== qualifiedCity.name.toLowerCase()) {
        throw new ApiError(httpStatus.CONFLICT, 'city does not match referenced mallId');
      }
    }

    return { mall, cityName: canonicalCityName };
  }

  if (!mallName) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Provide mallId or mallName');
  }

  let cityDoc: CityDocument | null = null;
  if (hasCityQualifier) {
    cityDoc = await resolveCityReference(input);
  }

  const mallQuery: Record<string, unknown> = {
    name: exactCaseInsensitiveRegex(mallName),
  };
  if (cityDoc) {
    mallQuery.$or = [
      { cityId: cityDoc._id },
      { cityId: { $exists: false }, city: exactCaseInsensitiveRegex(cityDoc.name) },
    ];
  }

  const matches = await MallModel.find(mallQuery);
  if (matches.length > 1) {
    throw new ApiError(
      httpStatus.CONFLICT,
      `Multiple malls match "${mallName}"; specify mallId or city`,
    );
  }
  if (matches.length === 0) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Referenced mall not found');
  }

  const mall = matches[0];
  if (!cityDoc && mall.cityId) {
    cityDoc = await CityModel.findById(mall.cityId);
  }

  return { mall, cityName: cityDoc?.name ?? mall.city };
}

/**
 * Update a City and propagate retained display fields (city, cityCode) to child malls and shops.
 */
export async function updateCityAndSyncChildren(
  cityId: string,
  updateData: CityUpdateInput,
): Promise<{ city: CityDocument; syncedMallsCount: number; syncedShopsCount: number }> {
  const objectId = toObjectId(cityId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid cityId format');
  }

  const existing = await CityModel.findById(objectId);
  if (!existing) {
    throw new ApiError(httpStatus.NOT_FOUND, 'City not found');
  }

  if (updateData.cityCode !== undefined) {
    const codeConflict = await CityModel.findOne({
      _id: { $ne: objectId },
      cityCode: updateData.cityCode,
    });
    if (codeConflict) {
      throw new ApiError(httpStatus.CONFLICT, `City code ${updateData.cityCode} is already in use`);
    }
  }

  const previousName = existing.name;
  if (updateData.name !== undefined) existing.name = updateData.name;
  if (updateData.displayName !== undefined) {
    existing.displayName = updateData.displayName;
  } else if (updateData.name !== undefined && existing.displayName === previousName) {
    existing.displayName = undefined;
  }
  if (updateData.aliases !== undefined) {
    existing.aliases = updateData.aliases;
  } else if (updateData.name !== undefined && previousName) {
    existing.aliases = [...(existing.aliases ?? []), previousName];
  }
  if (updateData.slug !== undefined) existing.slug = updateData.slug;
  if (updateData.cityCode !== undefined) existing.cityCode = updateData.cityCode;
  if (updateData.state !== undefined) existing.state = updateData.state;
  if (updateData.countryCode !== undefined) existing.countryCode = updateData.countryCode;
  if (updateData.timezone !== undefined) existing.timezone = updateData.timezone;
  if (updateData.center === null) {
    existing.center = undefined;
  } else if (updateData.center !== undefined) {
    existing.center = updateData.center;
  }
  if (updateData.isActive !== undefined) existing.isActive = updateData.isActive;

  await existing.validate();

  const regionSlugConflict = await CityModel.findOne({
    _id: { $ne: objectId },
    countryCode: existing.countryCode,
    stateKey: existing.stateKey,
    slug: existing.slug,
  });
  if (regionSlugConflict) {
    throw new ApiError(
      httpStatus.CONFLICT,
      `City "${existing.name}" in "${existing.state}" (${existing.countryCode}) already exists`,
    );
  }

  const updated = await existing.save();

  const mallSyncResult = await MallModel.updateMany(
    { cityId: updated._id },
    { $set: { city: updated.name, cityCode: updated.cityCode } },
  );

  const childMalls = await MallModel.find({ cityId: updated._id }).select('_id').lean();
  let syncedShopsCount = 0;
  if (childMalls.length > 0) {
    const mallObjectIds = childMalls.map((mall) => mall._id);
    const mallStringIds = mallObjectIds.map((id) => id.toString());
    const shopSyncResult = await ShopModel.updateMany(
      { mallId: { $in: [...mallObjectIds, ...mallStringIds] } },
      { $set: { city: updated.name } },
    );
    syncedShopsCount = shopSyncResult.modifiedCount ?? 0;
  }

  return {
    city: updated,
    syncedMallsCount: mallSyncResult.modifiedCount ?? 0,
    syncedShopsCount,
  };
}

/**
 * Update a Mall (including optional City reassignment, floor guard, and lifecycle tracking)
 * and propagate display fields to child shops.
 */
export async function updateMallAndSyncChildren(
  mallId: string,
  updateData: MallUpdateInput,
): Promise<{ mall: MallDocument; syncedShopsCount: number }> {
  const objectId = toObjectId(mallId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid mallId format');
  }

  const existing = await MallModel.findById(objectId);
  if (!existing) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Mall not found');
  }

  if (updateData.cityId || updateData.cityCode !== undefined || updateData.city) {
    const targetCity = await resolveCityReference({
      cityId: updateData.cityId,
      cityCode: updateData.cityCode,
      city: updateData.city,
    });
    existing.cityId = targetCity._id as Types.ObjectId;
    existing.city = targetCity.name;
    existing.cityCode = targetCity.cityCode;
  }

  if (updateData.floors !== undefined) {
    const { floors, duplicateCodes } = normalizeAndSortFloors(updateData.floors);
    if (duplicateCodes.length > 0) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Duplicate floor codes are not allowed within a mall: ${duplicateCodes.join(', ')}`,
      );
    }
    const nextCodes = new Set(floors.map((floor) => floor.code));
    const childShops = await ShopModel.find({
      mallId: { $in: [existing._id, existing._id.toString()] },
    })
      .select('floorNo floorCodes status')
      .lean();

    const occupiedRemoved = new Set<string>();
    for (const shop of childShops) {
      const shopRecord = shop as unknown as {
        floorNo?: string;
        floorCodes?: string[];
        status?: CatalogStatus;
      };
      if (
        shopRecord.status === CATALOG_STATUSES.ARCHIVED ||
        shopRecord.status === CATALOG_STATUSES.PERMANENTLY_CLOSED
      ) {
        continue;
      }
      const refs =
        Array.isArray(shopRecord.floorCodes) && shopRecord.floorCodes.length > 0
          ? shopRecord.floorCodes
          : shopRecord.floorNo
            ? [shopRecord.floorNo]
            : [];
      for (const ref of refs) {
        const normalizedRef = normalizeFloorCode(ref);
        if (normalizedRef && !nextCodes.has(normalizedRef)) {
          occupiedRemoved.add(normalizedRef);
        }
      }
    }

    if (occupiedRemoved.size > 0) {
      throw new ApiError(
        httpStatus.CONFLICT,
        `Cannot remove occupied floor(s): ${Array.from(occupiedRemoved).sort().join(', ')}`,
      );
    }

    existing.floors = floors;
    existing.noOffloor = floors.length;
  } else if (updateData.noOffloor !== undefined) {
    existing.noOffloor = updateData.noOffloor;
  }

  if (updateData.name !== undefined) existing.name = updateData.name;
  if (updateData.slug !== undefined) existing.slug = updateData.slug;
  if (updateData.description !== undefined) existing.description = updateData.description;
  if (updateData.address !== undefined) existing.address = updateData.address;
  if (updateData.addressDetails !== undefined) existing.addressDetails = updateData.addressDetails;
  if (updateData.location === null) {
    existing.location = undefined;
  } else if (updateData.location !== undefined) {
    existing.location = updateData.location;
  }
  if (updateData.contact !== undefined) existing.contact = updateData.contact;
  if (updateData.website !== undefined) existing.website = updateData.website;
  if (updateData.mallImg !== undefined) existing.mallImg = updateData.mallImg;
  if (updateData.images !== undefined) existing.images = updateData.images;
  if (updateData.venueType !== undefined) existing.venueType = updateData.venueType;
  if (updateData.facilities !== undefined) existing.facilities = updateData.facilities;
  if (updateData.verification !== undefined) existing.verification = updateData.verification;
  if (updateData.coverage !== undefined) existing.coverage = updateData.coverage;
  if (updateData.openingHours !== undefined) existing.openingHours = updateData.openingHours;
  if (updateData.exceptions !== undefined) existing.exceptions = updateData.exceptions;
  if (updateData.closureReason === null || updateData.closureReason === '') {
    existing.closureReason = undefined;
  } else if (updateData.closureReason !== undefined) {
    existing.closureReason = updateData.closureReason;
  }
  if (updateData.reopenAt === null || updateData.reopenAt === '') {
    existing.reopenAt = undefined;
  } else if (updateData.reopenAt !== undefined) {
    existing.reopenAt = updateData.reopenAt;
  }

  if (updateData.status !== undefined && updateData.status !== existing.status) {
    const prevStatus = existing.status;
    if (updateData.status === CATALOG_STATUSES.ARCHIVED) {
      existing.previousStatus = existing.status;
    } else if (existing.status === CATALOG_STATUSES.ARCHIVED) {
      existing.previousStatus = undefined;
    }
    if (updateData.status === CATALOG_STATUSES.ACTIVE) {
      if (updateData.closureReason === undefined) existing.closureReason = undefined;
      if (updateData.reopenAt === undefined) existing.reopenAt = undefined;
      if (prevStatus === CATALOG_STATUSES.DRAFT) {
        const hasAddress = Boolean(existing.addressDetails?.street?.trim() || existing.address?.trim());
        const hasFloors = Boolean((existing.floors && existing.floors.length > 0) || existing.noOffloor > 0);
        if (!hasAddress || !hasFloors || !existing.description?.trim()) {
          throw new ApiError(
            httpStatus.BAD_REQUEST,
            'Cannot publish draft mall without address, description, and floor configuration',
          );
        }
      }
    }
    existing.status = updateData.status;
  }

  await existing.validate();

  if (existing.cityId && existing.slug) {
    const slugConflict = await MallModel.findOne({
      _id: { $ne: objectId },
      cityId: existing.cityId,
      slug: existing.slug,
    });
    if (slugConflict) {
      throw new ApiError(
        httpStatus.CONFLICT,
        `Mall slug "${existing.slug}" already exists in ${existing.city}`,
      );
    }
  }

  const updated = await existing.save();

  const shopSyncResult = await ShopModel.updateMany(
    { mallId: { $in: [updated._id, updated._id.toString()] } },
    { $set: { mallName: updated.name, city: updated.city } },
  );

  return {
    mall: updated,
    syncedShopsCount: shopSyncResult.modifiedCount ?? 0,
  };
}

/**
 * Build a transition-safe Mongoose filter for listing Malls by cityId, cityCode, city name/alias,
 * and publication visibility.
 */
function buildStatusFilterClause(
  status: string | undefined,
  includeUnpublished: boolean,
): Record<string, unknown> | null {
  if (!status || !status.trim()) return null;
  const normalized = status.trim();
  if (
    !includeUnpublished &&
    !PUBLIC_VISIBLE_STATUSES.includes(normalized as CatalogStatus)
  ) {
    return { _id: { $in: [] } };
  }
  if (normalized === CATALOG_STATUSES.ACTIVE) {
    return {
      $or: [{ status: CATALOG_STATUSES.ACTIVE }, { status: { $exists: false } }],
    };
  }
  return { status: normalized };
}

export async function buildMallFilter(query: {
  city?: string;
  cityId?: string;
  cityCode?: number | string;
  status?: string;
  q?: string;
  includeUnpublished?: boolean | string;
}): Promise<Record<string, unknown>> {
  const clauses: Record<string, unknown>[] = [];
  const includeUnpublished =
    query.includeUnpublished === true || query.includeUnpublished === 'true';

  if (!includeUnpublished) {
    clauses.push({
      $or: [
        { status: { $in: [...PUBLIC_VISIBLE_STATUSES] } },
        { status: { $exists: false } },
      ],
    });
  }

  const statusClause = buildStatusFilterClause(query.status, includeUnpublished);
  if (statusClause) {
    clauses.push(statusClause);
  }

  if (query.q && query.q.trim()) {
    const searchRegex = new RegExp(escapeRegex(query.q.trim()), 'i');
    clauses.push({
      $or: [
        { name: searchRegex },
        { city: searchRegex },
        { address: searchRegex },
        { 'addressDetails.locality': searchRegex },
      ],
    });
  }

  if (query.cityId) {
    const objectId = toObjectId(query.cityId);
    if (!objectId) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid cityId format');
    }
    clauses.push({ cityId: objectId });
  }

  const parsedCode = parseOptionalCityCode(query.cityCode);
  if (parsedCode !== undefined) {
    const cityByCode = await CityModel.findOne({ cityCode: parsedCode }).select('_id').lean();
    if (cityByCode) {
      clauses.push({
        $or: [
          { cityId: cityByCode._id },
          { cityId: { $exists: false }, cityCode: parsedCode },
        ],
      });
    } else {
      clauses.push({ cityCode: parsedCode });
    }
  }

  if (query.city && query.city.trim()) {
    const cityRegex = exactCaseInsensitiveRegex(query.city);
    const normalized = normalizeCityText(query.city);
    const slugCandidate = normalizeSlug(query.city);
    const matchingCities = await CityModel.find({
      $or: [
        { name: cityRegex },
        { displayName: cityRegex },
        ...(slugCandidate ? [{ slug: slugCandidate }] : []),
        { normalizedAliases: normalized },
      ],
    })
      .select('_id isActive')
      .lean();
    if (matchingCities.length > 0) {
      const activeIds = matchingCities
        .filter((c) => c.isActive !== false)
        .map((c) => c._id);
      clauses.push({
        $or: [
          { cityId: { $in: activeIds } },
          ...(activeIds.length > 0 ? [{ cityId: { $exists: false }, city: cityRegex }] : []),
        ],
      });
    } else {
      clauses.push({ city: cityRegex });
    }
  }

  if (clauses.length === 0) return {};
  return clauses.length === 1 ? clauses[0] : { $and: clauses };
}

/**
 * Build a transition-safe Mongoose filter for listing Shops using canonical Mall/City refs
 * while supporting legacy unmigrated records during rollout.
 */
export async function buildShopFilter(query: {
  mallId?: string;
  mallName?: string;
  cityId?: string;
  city?: string;
  floorNo?: string;
  shopType?: string;
  status?: string;
  includeUnpublished?: boolean | string;
}): Promise<Record<string, unknown>> {
  const clauses: Record<string, unknown>[] = [];
  const includeUnpublished =
    query.includeUnpublished === true || query.includeUnpublished === 'true';

  if (!includeUnpublished) {
    clauses.push({
      $or: [
        { status: { $in: [...PUBLIC_VISIBLE_STATUSES] } },
        { status: { $exists: false } },
      ],
    });

    const [inactiveCities, hiddenMalls] = await Promise.all([
      CityModel.find({ isActive: false }).select('_id name').lean(),
      MallModel.find({ status: { $exists: true, $nin: [...PUBLIC_VISIBLE_STATUSES] } })
        .select('_id')
        .lean(),
    ]);
    const inactiveCityMalls =
      inactiveCities.length > 0
        ? await MallModel.find({ cityId: { $in: inactiveCities.map((c) => c._id) } })
            .select('_id')
            .lean()
        : [];
    const hiddenMallRefs = Array.from(
      new Set([...hiddenMalls, ...inactiveCityMalls].flatMap((m) => [m._id, m._id.toString()])),
    );
    if (hiddenMallRefs.length > 0) {
      clauses.push({ mallId: { $nin: hiddenMallRefs } });
    }
    if (inactiveCities.length > 0) {
      const inactiveCityNames = inactiveCities.map((c) => exactCaseInsensitiveRegex(c.name));
      clauses.push({
        $or: [
          { mallId: { $exists: true, $ne: null } },
          { city: { $nin: inactiveCityNames } },
        ],
      });
    }
  }

  const statusClause = buildStatusFilterClause(query.status, includeUnpublished);
  if (statusClause) {
    clauses.push(statusClause);
  }

  if (query.mallId && query.mallId.trim()) {
    const objectId = toObjectId(query.mallId);
    if (!objectId) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid mallId format');
    }
    // Support both migrated ObjectId and pre-backfill string mallId records via index scan.
    clauses.push({ mallId: { $in: [objectId, objectId.toString()] } });
  }

  if (query.cityId && query.cityId.trim()) {
    const cityObjectId = toObjectId(query.cityId);
    if (!cityObjectId) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Invalid cityId format');
    }
    const malls = await MallModel.find({ cityId: cityObjectId }).select('_id').lean();
    const mallRefs = malls.flatMap((m) => [m._id, m._id.toString()]);
    clauses.push({ mallId: { $in: mallRefs } });
  }

  if (query.city && query.city.trim()) {
    const cityRegex = exactCaseInsensitiveRegex(query.city);
    const normalized = normalizeCityText(query.city);
    const slugCandidate = normalizeSlug(query.city);
    const matchingCities = await CityModel.find({
      $or: [
        { name: cityRegex },
        { displayName: cityRegex },
        ...(slugCandidate ? [{ slug: slugCandidate }] : []),
        { normalizedAliases: normalized },
      ],
    })
      .select('_id isActive')
      .lean();
    const activeCityIds = matchingCities
      .filter((c) => c.isActive !== false)
      .map((c) => c._id);
    const mallMatchFilter =
      matchingCities.length > 0
        ? {
            $or: [
              { cityId: { $in: activeCityIds } },
              ...(activeCityIds.length > 0 ? [{ cityId: { $exists: false }, city: cityRegex }] : []),
            ],
          }
        : { city: cityRegex };

    const cityMalls = await MallModel.find(mallMatchFilter).select('_id').lean();
    const mallRefs = cityMalls.flatMap((m) => [m._id, m._id.toString()]);
    if (mallRefs.length > 0) {
      clauses.push({
        $or: [
          { mallId: { $in: mallRefs } },
          { mallId: { $exists: false }, city: cityRegex },
        ],
      });
    } else if (matchingCities.length > 0) {
      clauses.push({ mallId: { $exists: false }, city: cityRegex });
    } else {
      clauses.push({ city: cityRegex });
    }
  }

  if (query.mallName && query.mallName.trim()) {
    const mallRegex = exactCaseInsensitiveRegex(query.mallName);
    const matchingMalls = await MallModel.find({ name: mallRegex }).select('_id').lean();
    if (matchingMalls.length > 0) {
      const mallRefs = matchingMalls.flatMap((m) => [m._id, m._id.toString()]);
      clauses.push({
        $or: [
          { mallId: { $in: mallRefs } },
          { mallId: { $exists: false }, mallName: mallRegex },
        ],
      });
    } else {
      clauses.push({ mallName: mallRegex });
    }
  }

  if (query.floorNo && query.floorNo !== 'ALL') {
    clauses.push({ floorNo: new RegExp(escapeRegex(String(query.floorNo)), 'i') });
  }

  if (query.shopType && query.shopType !== 'ALL') {
    clauses.push({ shopType: new RegExp(escapeRegex(String(query.shopType)), 'i') });
  }

  if (clauses.length === 0) return {};
  return clauses.length === 1 ? clauses[0] : { $and: clauses };
}
