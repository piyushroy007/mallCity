import {
  CatalogAddressDTO,
  CatalogContactDTO,
  CatalogCoverage,
  CatalogStatus,
  CatalogVerificationDTO,
  MallFloorDTO,
  VenueType,
} from './catalog.types';
import { GeoPointDTO } from './geo.dto';
import {
  DatedExceptionDTO,
  OpeningStatusDTO,
  WeekdayScheduleDTO,
} from './hours.dto';

export interface MallDTO {
  id?: string;
  _id?: string;
  /** Canonical City reference ID (string representation of City._id). */
  cityId?: string;
  name: string;
  /** Normalized URL-safe slug unique within a city (e.g. "ambience-mall"). */
  slug?: string;
  /** Retained display city name synchronized from the parent City. */
  city: string;
  /** Retained legacy city code synchronized from the parent City during transition. */
  cityCode: number;
  description: string;
  /** Total configured levels (synchronized with floors.length when floors are present). */
  noOffloor: number;
  /** Ordered floor definitions within the mall (e.g. LG, G, L1). */
  floors?: MallFloorDTO[];
  /** Formatted display address string retained for summary cards and legacy callers. */
  address: string;
  /** Structured street/locality/postalCode address fields. */
  addressDetails?: CatalogAddressDTO;
  /** Optional GeoJSON Point [longitude, latitude]. */
  location?: GeoPointDTO;
  /** Verified contact details. */
  contact?: CatalogContactDTO;
  /** Official mall website URL. */
  website?: string;
  /** Primary display image URL (mirrored with images[0]). */
  mallImg: string;
  /** Ordered mall image URLs. */
  images?: string[];
  /** Venue classification reserved for expansion (default MALL). */
  venueType?: VenueType;
  /** Optional reserved facility codes for future filtering. */
  facilities?: string[];
  /** Publication and closure lifecycle state. */
  status?: CatalogStatus;
  /** Recorded prior live state before archiving so restore returns accurately. */
  previousStatus?: CatalogStatus;
  closureReason?: string;
  reopenAt?: string | Date;
  verification?: CatalogVerificationDTO;
  coverage?: CatalogCoverage;
  /** Weekly local opening hour intervals per weekday. */
  openingHours?: WeekdayScheduleDTO[];
  /** Dated local holiday/special-hours exceptions. */
  exceptions?: DatedExceptionDTO[];
  /** Computed live opening status in the parent city timezone. */
  openingStatus?: OpeningStatusDTO;
  /** Derived active shop count returned on overview/list reads. */
  activeShopCount?: number;
  /** Derived per-floor active shop counts keyed by uppercase floorCode. */
  floorCounts?: Record<string, number>;
  /** Derived Google Maps directions URL using verified lat,lng coordinates. */
  directionsUrl?: string;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface CreateMallDTO {
  name: string;
  slug?: string;
  cityId?: string;
  city?: string;
  cityCode?: number;
  description: string;
  noOffloor?: number;
  floors?: MallFloorDTO[];
  address?: string;
  addressDetails?: CatalogAddressDTO;
  location?: GeoPointDTO;
  contact?: CatalogContactDTO;
  website?: string;
  mallImg?: string;
  images?: string[];
  venueType?: VenueType;
  facilities?: string[];
  status?: CatalogStatus;
  closureReason?: string;
  reopenAt?: string | Date;
  verification?: CatalogVerificationDTO;
  coverage?: CatalogCoverage;
  openingHours?: WeekdayScheduleDTO[];
  exceptions?: DatedExceptionDTO[];
}

export interface UpdateMallDTO {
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
  reopenAt?: string | Date | null;
  verification?: CatalogVerificationDTO;
  coverage?: CatalogCoverage;
  openingHours?: WeekdayScheduleDTO[];
  exceptions?: DatedExceptionDTO[];
}
