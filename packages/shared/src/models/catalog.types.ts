export const CATALOG_STATUSES = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  TEMPORARILY_CLOSED: 'TEMPORARILY_CLOSED',
  PERMANENTLY_CLOSED: 'PERMANENTLY_CLOSED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type CatalogStatus = (typeof CATALOG_STATUSES)[keyof typeof CATALOG_STATUSES];

export const PUBLIC_VISIBLE_STATUSES: readonly CatalogStatus[] = [
  CATALOG_STATUSES.ACTIVE,
  CATALOG_STATUSES.TEMPORARILY_CLOSED,
];

export type CatalogCoverage = 'unknown' | 'partial' | 'verified';

export type VenueType = 'MALL' | 'SHOPPING_COMPLEX' | 'HIGH_STREET' | 'MARKET';

export interface CatalogAddressDTO {
  street: string;
  locality?: string;
  postalCode?: string;
}

export interface CatalogContactDTO {
  phone?: string;
  email?: string;
  website?: string;
}

export interface CatalogVerificationDTO {
  source?: string;
  verifiedBy?: string;
  lastVerifiedAt?: string | Date;
  reviewDueAt?: string | Date;
}

export interface MallFloorDTO {
  code: string;
  name: string;
  order: number;
}
