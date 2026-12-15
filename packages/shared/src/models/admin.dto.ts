import { AudienceCode } from './category.dto';
import { BrandDTO } from './brand.dto';
import { CityDTO } from './city.dto';
import { MallDTO } from './mall.dto';
import { ShopDTO } from './shop.dto';
import { UserRole } from '../auth/roles';

export type AuditEntityType =
  | 'City'
  | 'Mall'
  | 'Category'
  | 'Brand'
  | 'Shop'
  | 'Import'
  | 'User';

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'ARCHIVE'
  | 'RESTORE'
  | 'PUBLISH'
  | 'TEMP_CLOSE'
  | 'REOPEN'
  | 'MOVE'
  | 'IMPORT_COMMIT'
  | 'CATEGORY_RETIRE';

export interface AuditLogDTO {
  id?: string;
  _id?: string;
  entityType: AuditEntityType;
  entityId: string;
  entityName?: string;
  action: AuditAction;
  actorId?: string;
  actorEmail?: string;
  actorRole?: UserRole;
  summary: string;
  changes?: Record<string, { before?: unknown; after?: unknown }>;
  createdAt?: string | Date;
}

export type ImportRowStatus = 'CREATE' | 'UPDATE' | 'UNCHANGED' | 'ERROR';

export interface ImportRowIssueDTO {
  rowNumber: number;
  field?: string;
  message: string;
}

export interface ImportPreviewRowDTO {
  rowNumber: number;
  externalKey: string;
  name: string;
  shopNumber?: string;
  floorCodes: string[];
  audiences: AudienceCode[];
  status: ImportRowStatus;
  existingShopId?: string;
  matchedBrandId?: string;
  errors: string[];
}

export interface ImportPreviewResponseDTO {
  mallId: string;
  mallName: string;
  dryRun: true;
  totalRows: number;
  createCount: number;
  updateCount: number;
  unchangedCount: number;
  errorCount: number;
  rows: ImportPreviewRowDTO[];
  issues: ImportRowIssueDTO[];
}

export interface ImportCommitResponseDTO {
  mallId: string;
  mallName: string;
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  skippedCount: number;
}

export interface DashboardSummaryDTO {
  cities: { total: number; active: number; inactive: number };
  malls: { total: number; active: number; draft: number; temporarilyClosed: number; archived: number };
  shops: { total: number; active: number; draft: number; temporarilyClosed: number; archived: number };
  categories: { total: number; active: number };
  brands: { total: number; active: number };
  staleVerifications: { malls: number; shops: number };
}

export interface UnifiedSearchResponseDTO {
  query: string;
  city?: CityDTO;
  malls: MallDTO[];
  shops: ShopDTO[];
  brands: BrandDTO[];
}

export const ANALYTICS_EVENT_TYPES = [
  'page_view',
  'city_select',
  'mall_view',
  'shop_view',
  'directions_click',
  'intent_search',
] as const;

export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

export interface AnalyticsEventInputDTO {
  eventType: AnalyticsEventType;
  citySlug?: string;
  entityType?: 'City' | 'Mall' | 'Shop' | 'Brand' | 'Category';
  entityId?: string;
}

export interface OperationalMetricsDTO {
  uptimeSeconds: number;
  readiness: 'ready' | 'degraded';
  database: 'connected' | 'disconnected';
  requests: {
    total: number;
    status2xx: number;
    status4xx: number;
    status5xx: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
  };
  analytics: {
    totalEvents: number;
    byEvent: Record<AnalyticsEventType, number>;
    topCities: Array<{ citySlug: string; count: number }>;
  };
  generatedAt: string;
}
