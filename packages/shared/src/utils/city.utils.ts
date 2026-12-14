import { GeoPointDTO } from '../models/geo.dto';

export interface CityAliasGroup {
  canonical: string;
  displayName: string;
  aliases: string[];
}

export const KNOWN_CITY_ALIAS_GROUPS: readonly CityAliasGroup[] = [
  { canonical: 'Gurugram', displayName: 'Gurgaon', aliases: ['Gurgaon', 'Gurugram'] },
  { canonical: 'Bengaluru', displayName: 'Bengaluru', aliases: ['Bengaluru', 'Bangalore'] },
  { canonical: 'Mumbai', displayName: 'Mumbai', aliases: ['Mumbai', 'Bombay'] },
  { canonical: 'Chennai', displayName: 'Chennai', aliases: ['Chennai', 'Madras'] },
];

export function normalizeCityText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isValidSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function normalizeCountryCode(value?: string): string {
  const code = (value ?? 'IN').trim().toUpperCase();
  return code || 'IN';
}

export function isValidIanaTimezone(timezone: string): boolean {
  const trimmed = timezone.trim();
  if (!trimmed || (!trimmed.includes('/') && trimmed !== 'UTC')) {
    return false;
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function isValidGeoPoint(value: unknown): value is GeoPointDTO {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as { type?: unknown; coordinates?: unknown };
  if (candidate.type !== 'Point' || !Array.isArray(candidate.coordinates)) return false;
  if (candidate.coordinates.length !== 2) return false;
  const [lng, lat] = candidate.coordinates;
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

export function buildCityAliases(input: {
  name: string;
  displayName?: string;
  aliases?: string[];
  slug?: string;
}): {
  displayName: string;
  aliases: string[];
  normalizedAliases: string[];
} {
  const rawName = input.name.trim();
  const explicitDisplay = input.displayName?.trim();
  const seedTerms = [rawName, explicitDisplay, ...(input.aliases ?? [])]
    .map((term) => (typeof term === 'string' ? term.trim() : ''))
    .filter(Boolean);

  const matchedGroup = KNOWN_CITY_ALIAS_GROUPS.find((group) => {
    const groupTerms = group.aliases.map(normalizeCityText);
    return seedTerms.some((term) => groupTerms.includes(normalizeCityText(term)));
  });

  const displayName = explicitDisplay || matchedGroup?.displayName || rawName;
  const ordered = [rawName, displayName, ...(input.aliases ?? []), ...(matchedGroup?.aliases ?? [])];

  const aliases: string[] = [];
  const seen = new Set<string>();
  for (const term of ordered) {
    const clean = typeof term === 'string' ? term.trim() : '';
    if (!clean) continue;
    const key = normalizeCityText(clean);
    if (!seen.has(key)) {
      seen.add(key);
      aliases.push(clean);
    }
  }

  const normalizedAliases = Array.from(
    new Set([
      ...seen,
      ...(input.slug ? [normalizeCityText(input.slug)] : []),
    ]),
  );

  return { displayName, aliases, normalizedAliases };
}
