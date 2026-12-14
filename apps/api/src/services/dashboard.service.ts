import { CATALOG_STATUSES, DashboardSummaryDTO } from '@mallcity/shared';
import { BrandModel } from '../models/brand.model';
import { CategoryModel } from '../models/category.model';
import { CityModel } from '../models/city.model';
import { MallModel } from '../models/mall.model';
import { ShopModel } from '../models/shop.model';

/**
 * Aggregate live status breakdown and verification due counts for Admin Dashboard.
 */
export async function getDashboardSummary(now = new Date()): Promise<DashboardSummaryDTO> {
  const [
    cityTotal,
    cityActive,
    mallTotal,
    mallActive,
    mallDraft,
    mallTempClosed,
    mallArchived,
    shopTotal,
    shopActive,
    shopDraft,
    shopTempClosed,
    shopArchived,
    catTotal,
    catActive,
    brandTotal,
    brandActive,
    staleMalls,
    staleShops,
  ] = await Promise.all([
    CityModel.countDocuments({}),
    CityModel.countDocuments({ isActive: { $ne: false } }),
    MallModel.countDocuments({}),
    MallModel.countDocuments({
      $or: [{ status: CATALOG_STATUSES.ACTIVE }, { status: { $exists: false } }],
    }),
    MallModel.countDocuments({ status: CATALOG_STATUSES.DRAFT }),
    MallModel.countDocuments({ status: CATALOG_STATUSES.TEMPORARILY_CLOSED }),
    MallModel.countDocuments({ status: CATALOG_STATUSES.ARCHIVED }),
    ShopModel.countDocuments({}),
    ShopModel.countDocuments({
      $or: [{ status: CATALOG_STATUSES.ACTIVE }, { status: { $exists: false } }],
    }),
    ShopModel.countDocuments({ status: CATALOG_STATUSES.DRAFT }),
    ShopModel.countDocuments({ status: CATALOG_STATUSES.TEMPORARILY_CLOSED }),
    ShopModel.countDocuments({ status: CATALOG_STATUSES.ARCHIVED }),
    CategoryModel.countDocuments({}),
    CategoryModel.countDocuments({ isActive: { $ne: false } }),
    BrandModel.countDocuments({}),
    BrandModel.countDocuments({ isActive: { $ne: false } }),
    MallModel.countDocuments({
      status: { $ne: CATALOG_STATUSES.ARCHIVED },
      $or: [
        { 'verification.lastVerifiedAt': { $exists: false } },
        { 'verification.reviewDueAt': { $lte: now } },
      ],
    }),
    ShopModel.countDocuments({
      status: { $ne: CATALOG_STATUSES.ARCHIVED },
      $or: [
        { 'verification.lastVerifiedAt': { $exists: false } },
        { 'verification.reviewDueAt': { $lte: now } },
      ],
    }),
  ]);

  return {
    cities: {
      total: cityTotal,
      active: cityActive,
      inactive: Math.max(0, cityTotal - cityActive),
    },
    malls: {
      total: mallTotal,
      active: mallActive,
      draft: mallDraft,
      temporarilyClosed: mallTempClosed,
      archived: mallArchived,
    },
    shops: {
      total: shopTotal,
      active: shopActive,
      draft: shopDraft,
      temporarilyClosed: shopTempClosed,
      archived: shopArchived,
    },
    categories: {
      total: catTotal,
      active: catActive,
    },
    brands: {
      total: brandTotal,
      active: brandActive,
    },
    staleVerifications: {
      malls: staleMalls,
      shops: staleShops,
    },
  };
}
