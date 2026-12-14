import { CatalogAddressDTO, MallFloorDTO } from '../models/catalog.types';
import { GeoPointDTO } from '../models/geo.dto';
import { isValidGeoPoint } from './city.utils';

export function normalizeFloorCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '_');
}

export function normalizeAndSortFloors(floors: MallFloorDTO[]): {
  floors: MallFloorDTO[];
  duplicateCodes: string[];
} {
  const seen = new Set<string>();
  const duplicateCodes: string[] = [];
  const normalized: MallFloorDTO[] = [];

  for (const floor of floors) {
    const code = normalizeFloorCode(floor.code);
    const name = floor.name.trim();
    const order = Number(floor.order);
    if (!code || !name || !Number.isFinite(order)) {
      continue;
    }
    if (seen.has(code)) {
      duplicateCodes.push(code);
      continue;
    }
    seen.add(code);
    normalized.push({ code, name, order });
  }

  normalized.sort((a, b) => (a.order !== b.order ? a.order - b.order : a.code.localeCompare(b.code)));
  return { floors: normalized, duplicateCodes };
}

export function buildDefaultFloors(count: number): MallFloorDTO[] {
  const safeCount = Math.max(1, Math.floor(count));
  const result: MallFloorDTO[] = [{ code: 'G', name: 'Ground Floor', order: 0 }];
  for (let i = 1; i < safeCount; i++) {
    result.push({ code: `L${i}`, name: `Level ${i}`, order: i });
  }
  return result;
}

export function formatAddressSummary(details?: CatalogAddressDTO, fallback?: string): string {
  if (details) {
    const parts = [details.street, details.locality, details.postalCode]
      .map((part) => (typeof part === 'string' ? part.trim() : ''))
      .filter(Boolean);
    if (parts.length > 0) {
      return parts.join(', ');
    }
  }
  return typeof fallback === 'string' ? fallback.trim() : '';
}

/**
 * Build a Google Maps directions link by reversing GeoJSON [lng, lat] coordinates
 * into destination=LAT,LNG per doc/api.md.
 */
export function buildGoogleMapsDirectionsUrl(location?: GeoPointDTO | null): string | undefined {
  if (!isValidGeoPoint(location)) return undefined;
  const [lng, lat] = location.coordinates;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
