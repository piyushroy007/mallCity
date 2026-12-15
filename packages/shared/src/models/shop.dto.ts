import {
  CatalogContactDTO,
  CatalogStatus,
  CatalogVerificationDTO,
} from './catalog.types';
import { ShopOfferingDTO } from './category.dto';
import { BrandDTO } from './brand.dto';
import {
  DatedExceptionDTO,
  HoursMode,
  OpeningStatusDTO,
  WeekdayScheduleDTO,
} from './hours.dto';
import { MallDTO } from './mall.dto';

export interface CuisineOptionDTO {
  slug: string;
  label: string;
}

export const CUISINE_OPTIONS: readonly CuisineOptionDTO[] = [
  { slug: 'north-indian', label: 'North Indian' },
  { slug: 'south-indian', label: 'South Indian' },
  { slug: 'italian', label: 'Italian' },
  { slug: 'chinese', label: 'Chinese' },
  { slug: 'asian', label: 'Asian' },
  { slug: 'continental', label: 'Continental' },
  { slug: 'american', label: 'American' },
  { slug: 'fast-food', label: 'Fast Food' },
  { slug: 'cafe', label: 'Cafe & Bakery' },
  { slug: 'desserts', label: 'Desserts & Ice Cream' },
  { slug: 'mexican', label: 'Mexican' },
  { slug: 'street-food', label: 'Street Food' },
] as const;

export function formatCuisineLabel(slug: string): string {
  const match = CUISINE_OPTIONS.find((c) => c.slug === slug);
  if (match) return match.label;
  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export interface ShopDTO {
  id?: string;
  _id?: string;
  name: string;
  /** Normalized URL-safe slug unique within a mall. */
  slug?: string;
  /** Retained display city name synchronized from parent Mall/City during transition. */
  city: string;
  /** Retained display mall name synchronized from the parent Mall during transition. */
  mallName: string;
  /** Canonical Mall reference ID (string representation of Mall._id). */
  mallId?: string;
  /** Optional canonical Brand reference ID (omitted for independent stores). */
  brandId?: string;
  /** Stable per-mall external key used for idempotent Excel/CSV imports. */
  externalKey?: string;
  /** Unit / suite identifier preserved as text (e.g. "F-124", "004"). */
  shopNumber?: string;
  /** Canonical ordered/normalized floor codes occupied by the outlet (e.g. ["L1"]). */
  floorCodes?: string[];
  /** Optional mall wing or zone label. */
  zone?: string;
  description: string;
  /** Primary display category label retained for transition views. */
  shopType: string;
  /** Structured offerings pairing each category with its explicit audience codes. */
  offerings?: ShopOfferingDTO[];
  /** Optional cuisine tags/IDs for food & dining outlets. */
  cuisineIds?: string[];
  /** Primary display floor label retained for transition views. */
  floorNo: string;
  /** Primary display image URL (mirrored with images[0]). */
  shopImg: string;
  /** Ordered outlet image URLs. */
  images?: string[];
  address?: string;
  /** Primary phone number preserved as text. */
  contactNumber?: string;
  /** Structured contact details. */
  contact?: CatalogContactDTO;
  /** Optional moderated aggregate rating (never auto-generated). */
  rating?: number;
  status?: CatalogStatus;
  previousStatus?: CatalogStatus;
  closureReason?: string;
  reopenAt?: string | Date;
  verification?: CatalogVerificationDTO;
  /** Whether outlet inherits mall hours or defines weekday overrides. */
  hoursMode?: HoursMode;
  openingHours?: WeekdayScheduleDTO[];
  exceptions?: DatedExceptionDTO[];
  openingStatus?: OpeningStatusDTO;
  /** Direct Google Maps directions link inherited from the parent mall when available. */
  directionsUrl?: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface ShopDetailResponseDTO {
  shop: ShopDTO;
  mall?: MallDTO;
  brand?: BrandDTO;
  directionsUrl?: string;
}

export interface CreateShopDTO {
  name: string;
  slug?: string;
  city?: string;
  mallName?: string;
  mallId?: string;
  brandId?: string;
  externalKey?: string;
  shopNumber?: string;
  floorCodes?: string[];
  zone?: string;
  description: string;
  shopType?: string;
  offerings?: ShopOfferingDTO[];
  cuisineIds?: string[];
  floorNo?: string;
  shopImg?: string;
  images?: string[];
  address?: string;
  contactNumber?: string;
  contact?: CatalogContactDTO;
  status?: CatalogStatus;
  closureReason?: string;
  reopenAt?: string | Date;
  verification?: CatalogVerificationDTO;
  hoursMode?: HoursMode;
  openingHours?: WeekdayScheduleDTO[];
  exceptions?: DatedExceptionDTO[];
}

export interface UpdateShopDTO {
  name?: string;
  slug?: string;
  city?: string;
  mallName?: string;
  mallId?: string;
  brandId?: string | null;
  externalKey?: string | null;
  shopNumber?: string | null;
  floorCodes?: string[];
  zone?: string | null;
  description?: string;
  shopType?: string;
  offerings?: ShopOfferingDTO[];
  cuisineIds?: string[];
  floorNo?: string;
  shopImg?: string;
  images?: string[];
  address?: string | null;
  contactNumber?: string | null;
  contact?: CatalogContactDTO;
  status?: CatalogStatus;
  closureReason?: string | null;
  reopenAt?: string | Date | null;
  verification?: CatalogVerificationDTO;
  hoursMode?: HoursMode;
  openingHours?: WeekdayScheduleDTO[];
  exceptions?: DatedExceptionDTO[];
}
