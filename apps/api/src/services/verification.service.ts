import httpStatus from 'http-status';
import {
  CATALOG_STATUSES,
  CatalogVerificationDTO,
  JwtPayload,
} from '@mallcity/shared';
import { MallModel } from '../models/mall.model';
import { ShopModel } from '../models/shop.model';
import { ApiError } from '../utils/ApiError';
import { recordAuditLog } from './audit-log.service';
import { escapeRegex, toObjectId } from './catalog-relationship.service';

export interface VerifyEntityInput {
  entityType: 'Mall' | 'Shop';
  entityId: string;
  source: string;
  verifiedBy?: string;
  reviewDueAt?: string | Date;
  actor?: JwtPayload;
}

export interface VerificationCoverageReport {
  generatedAt: string;
  cityFilter?: string;
  mallsTotal: number;
  mallsVerified: number;
  mallsDueReview: number;
  shopsTotal: number;
  shopsVerified: number;
  shopsDueReview: number;
  dueItems: Array<{
    entityType: 'Mall' | 'Shop';
    id: string;
    name: string;
    city: string;
    mallName?: string;
    lastVerifiedAt?: string;
    reviewDueAt?: string;
  }>;
}

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export async function verifyCatalogEntity(input: VerifyEntityInput): Promise<{
  entityType: 'Mall' | 'Shop';
  id: string;
  name: string;
  verification: CatalogVerificationDTO;
}> {
  const objectId = toObjectId(input.entityId);
  if (!objectId) {
    throw new ApiError(httpStatus.BAD_REQUEST, `Invalid ${input.entityType.toLowerCase()} ID format`);
  }

  const now = new Date();
  const nextReview = input.reviewDueAt
    ? new Date(input.reviewDueAt)
    : new Date(now.getTime() + NINETY_DAYS_MS);
  const verification: CatalogVerificationDTO = {
    source: input.source.trim(),
    verifiedBy: (input.verifiedBy || input.actor?.email || 'admin').trim(),
    lastVerifiedAt: now.toISOString(),
    reviewDueAt: nextReview.toISOString(),
  };

  if (input.entityType === 'Mall') {
    const mall = await MallModel.findById(objectId);
    if (!mall) {
      throw new ApiError(httpStatus.NOT_FOUND, 'Mall not found');
    }
    mall.verification = verification;
    if (mall.coverage !== 'verified') {
      mall.coverage = 'verified';
    }
    await mall.save();
    await recordAuditLog({
      entityType: 'Mall',
      entityId: String(mall._id),
      entityName: mall.name,
      action: 'UPDATE',
      actor: input.actor,
      summary: `Verified mall ${mall.name} via ${verification.source}`,
    });
    return { entityType: 'Mall', id: String(mall._id), name: mall.name, verification };
  }

  const shop = await ShopModel.findById(objectId);
  if (!shop) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Shop not found');
  }
  shop.verification = verification;
  await shop.save();
  await recordAuditLog({
    entityType: 'Shop',
    entityId: String(shop._id),
    entityName: shop.name,
    action: 'UPDATE',
    actor: input.actor,
    summary: `Verified outlet ${shop.name} (${shop.mallName}) via ${verification.source}`,
  });
  return { entityType: 'Shop', id: String(shop._id), name: shop.name, verification };
}

export async function getVerificationCoverageReport(options: {
  city?: string;
  now?: Date;
} = {}): Promise<VerificationCoverageReport> {
  const now = options.now ?? new Date();
  const cityRegex = options.city?.trim()
    ? new RegExp(`^${escapeRegex(options.city.trim())}$`, 'i')
    : undefined;

  const mallFilter: Record<string, unknown> = { status: { $ne: CATALOG_STATUSES.ARCHIVED } };
  const shopFilter: Record<string, unknown> = { status: { $ne: CATALOG_STATUSES.ARCHIVED } };
  if (cityRegex) {
    mallFilter.city = cityRegex;
    shopFilter.city = cityRegex;
  }

  const [malls, shops] = await Promise.all([
    MallModel.find(mallFilter).select('name city verification').lean(),
    ShopModel.find(shopFilter).select('name city mallName verification').lean(),
  ]);

  const isDue = (v?: { lastVerifiedAt?: Date | string; reviewDueAt?: Date | string }) => {
    if (!v?.lastVerifiedAt) return true;
    if (v.reviewDueAt && new Date(v.reviewDueAt).getTime() <= now.getTime()) return true;
    return false;
  };

  const dueItems: VerificationCoverageReport['dueItems'] = [];
  let mallsVerified = 0;
  let mallsDueReview = 0;
  for (const mall of malls) {
    if (isDue(mall.verification)) {
      mallsDueReview += 1;
      dueItems.push({
        entityType: 'Mall',
        id: String(mall._id),
        name: mall.name,
        city: mall.city,
        lastVerifiedAt: mall.verification?.lastVerifiedAt
          ? new Date(mall.verification.lastVerifiedAt).toISOString()
          : undefined,
        reviewDueAt: mall.verification?.reviewDueAt
          ? new Date(mall.verification.reviewDueAt).toISOString()
          : undefined,
      });
    } else {
      mallsVerified += 1;
    }
  }

  let shopsVerified = 0;
  let shopsDueReview = 0;
  for (const shop of shops) {
    if (isDue(shop.verification)) {
      shopsDueReview += 1;
      dueItems.push({
        entityType: 'Shop',
        id: String(shop._id),
        name: shop.name,
        city: shop.city,
        mallName: shop.mallName,
        lastVerifiedAt: shop.verification?.lastVerifiedAt
          ? new Date(shop.verification.lastVerifiedAt).toISOString()
          : undefined,
        reviewDueAt: shop.verification?.reviewDueAt
          ? new Date(shop.verification.reviewDueAt).toISOString()
          : undefined,
      });
    } else {
      shopsVerified += 1;
    }
  }

  return {
    generatedAt: now.toISOString(),
    ...(options.city?.trim() ? { cityFilter: options.city.trim() } : {}),
    mallsTotal: malls.length,
    mallsVerified,
    mallsDueReview,
    shopsTotal: shops.length,
    shopsVerified,
    shopsDueReview,
    dueItems,
  };
}
