import fs from 'fs';
import path from 'path';
import httpStatus from 'http-status';
import {
  CheckCityResponseDTO,
  CreateCityDTO,
  IndianCitiesPayloadDTO,
  IndianCityReferenceDTO,
  normalizeCityText,
  normalizeCountryCode,
  normalizeSlug,
} from '@mallcity/shared';
import { logger } from '../configs/logger';
import { CityDocument, CityModel } from '../models/city.model';
import { ApiError } from '../utils/ApiError';
import { escapeRegex, exactCaseInsensitiveRegex, toObjectId } from './catalog-relationship.service';

export interface CityListQuery {
  q?: string;
  countryCode?: string;
  state?: string;
  includeInactive?: boolean | string;
}

/** Build a MongoDB filter for listing or searching cities with alias and visibility support. */
export function buildCityListFilter(query: CityListQuery = {}): Record<string, unknown> {
  const clauses: Record<string, unknown>[] = [];
  const includeInactive =
    query.includeInactive === true || query.includeInactive === 'true';

  if (!includeInactive) {
    clauses.push({ isActive: { $ne: false } });
  }

  if (query.countryCode && query.countryCode.trim()) {
    clauses.push({ countryCode: normalizeCountryCode(query.countryCode) });
  }

  if (query.state && query.state.trim()) {
    const stateKey = normalizeCityText(query.state);
    clauses.push({
      $or: [
        { stateKey },
        { stateKey: { $exists: false }, state: exactCaseInsensitiveRegex(query.state) },
      ],
    });
  }

  if (query.q && query.q.trim()) {
    const raw = query.q.trim();
    const norm = normalizeCityText(raw);
    const slugQuery = normalizeSlug(raw);
    const prefixAliasRegex = new RegExp(`^${escapeRegex(norm)}`);
    const containsRegex = new RegExp(escapeRegex(raw), 'i');

    const orBranches: Record<string, unknown>[] = [
      { normalizedAliases: prefixAliasRegex },
      { name: containsRegex },
      { displayName: containsRegex },
      { state: containsRegex },
    ];
    if (slugQuery) {
      orBranches.push({ slug: new RegExp(`^${escapeRegex(slugQuery)}`) });
    }
    clauses.push({ $or: orBranches });
  }

  if (clauses.length === 0) return {};
  return clauses.length === 1 ? clauses[0] : { $and: clauses };
}

/** Query cities sorted deterministically by name, state, and country code. */
export async function listCities(query: CityListQuery = {}): Promise<CityDocument[]> {
  const filter = buildCityListFilter(query);
  return CityModel.find(filter).sort({ name: 1, state: 1, countryCode: 1 });
}

/**
 * Look up a city by numeric cityCode, MongoDB ObjectId, canonical slug, or normalized alias
 * and return the CheckCityResponseDTO contract expected by admin and lookup clients.
 */
export async function findCityForCheck(identifier: string): Promise<CheckCityResponseDTO> {
  const trimmed = identifier.trim();
  let city: CityDocument | null = null;

  if (trimmed && !Number.isNaN(Number(trimmed))) {
    city = await CityModel.findOne({ cityCode: Number(trimmed) });
  } else {
    const objectId = toObjectId(trimmed);
    if (objectId) {
      city = await CityModel.findById(objectId);
    } else if (trimmed) {
      const slugCandidate = normalizeSlug(trimmed);
      const aliasCandidate = normalizeCityText(trimmed);
      city = await CityModel.findOne({
        $or: [
          ...(slugCandidate ? [{ slug: slugCandidate }] : []),
          { normalizedAliases: aliasCandidate },
        ],
      });
    }
  }

  if (city) {
    return {
      value: true,
      msg: 'City Already Present',
      name: city.name,
      displayName: city.displayName,
      slug: city.slug,
      state: city.state,
      countryCode: city.countryCode,
      cityCode: city.cityCode,
      id: city.id,
    };
  }

  return {
    value: false,
    msg: 'cityId is new',
    name: '',
    state: '',
    cityCode: Number.isNaN(Number(trimmed)) ? 0 : Number(trimmed),
  };
}

/** Validate, normalize, check uniqueness, and persist a new City document. */
export async function createCityRecord(input: CreateCityDTO): Promise<CityDocument> {
  const doc = new CityModel(input);
  await doc.validate();

  const existingCode = await CityModel.findOne({ cityCode: doc.cityCode });
  if (existingCode) {
    throw new ApiError(httpStatus.CONFLICT, `City with code ${doc.cityCode} already exists`);
  }

  const existingRegionSlug = await CityModel.findOne({
    countryCode: doc.countryCode,
    stateKey: doc.stateKey,
    slug: doc.slug,
  });
  if (existingRegionSlug) {
    throw new ApiError(
      httpStatus.CONFLICT,
      `City "${doc.name}" in "${doc.state}" (${doc.countryCode}) already exists`,
    );
  }

  return doc.save();
}

let cachedIndianCities: IndianCitiesPayloadDTO | null = null;

export function getIndianCitiesCatalog(): IndianCitiesPayloadDTO {
  if (cachedIndianCities) {
    return cachedIndianCities;
  }
  const empty: IndianCitiesPayloadDTO = { cities: [] };
  try {
    const dataPath = path.resolve(__dirname, '../assets/cities.json');
    if (fs.existsSync(dataPath)) {
      cachedIndianCities = JSON.parse(fs.readFileSync(dataPath, 'utf-8')) as IndianCitiesPayloadDTO;
      return cachedIndianCities;
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn(`Could not load cities.json: ${message}`);
  }
  cachedIndianCities = empty;
  return empty;
}

export function filterIndianCitiesByState(state: string): IndianCityReferenceDTO[] {
  const normalized = state.trim().toLowerCase();
  return getIndianCitiesCatalog().cities.filter(
    (c) => Boolean(c.State) && c.State.toLowerCase() === normalized,
  );
}

export function filterIndianCitiesByDistrict(district: string): IndianCityReferenceDTO[] {
  const normalized = district.trim().toLowerCase();
  return getIndianCitiesCatalog().cities.filter(
    (c) => Boolean(c.District) && c.District.toLowerCase() === normalized,
  );
}
