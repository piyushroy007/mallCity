import httpStatus from 'http-status';
import { Types } from 'mongoose';
import {
  buildGoogleMapsDirectionsUrl,
  CreateMallDTO,
  MallDTO,
  normalizeSlug,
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
  includeUnpublished?: boolean | string;
}

/** List malls using canonical city filters and deterministic name + ID sorting. */
export async function listMalls(query: MallListQuery = {}): Promise<MallDocument[]> {
  const filter = await buildMallFilter(query);
  return MallModel.find(filter).sort({ name: 1, _id: 1 });
}

/**
 * Fetch a single mall overview by ObjectId or slug, verifying visibility rules
 * and returning derived activeShopCount and directionsUrl.
 */
export async function getMallOverview(
  identifier: string,
  options: {
    cityId?: string;
    city?: string;
    cityCode?: number | string;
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

  if (!includeUnpublished) {
    if (mall.status && !PUBLIC_VISIBLE_STATUSES.includes(mall.status)) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Mall not found');
    }
    if (mall.cityId) {
      const parentCity = await CityModel.findById(mall.cityId).select('isActive').lean();
      if (parentCity && parentCity.isActive === false) {
        throw new ApiError(httpStatus.NOT_FOUND, 'Mall not found');
      }
    }
  }

  const activeShopCount = await ShopModel.countDocuments({
    mallId: { $in: [mall._id, mall._id.toString()] },
    $or: [
      { status: { $in: [...PUBLIC_VISIBLE_STATUSES] } },
      { status: { $exists: false } },
    ],
  });

  const serialized = mall.toJSON() as unknown as MallDTO;
  const directionsUrl = buildGoogleMapsDirectionsUrl(serialized.location);

  return {
    ...serialized,
    activeShopCount,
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
