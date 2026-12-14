import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import httpStatus from 'http-status';
import { CATALOG_STATUSES } from '@mallcity/shared';
import { BrandModel } from '../src/models/brand.model';
import { CategoryModel } from '../src/models/category.model';
import { CityModel } from '../src/models/city.model';
import { MallModel } from '../src/models/mall.model';
import { ShopModel } from '../src/models/shop.model';
import { getDashboardSummary } from '../src/services/dashboard.service';
import { updateShopWithDiff } from '../src/services/shop.service';
import { updateMallAndSyncChildren } from '../src/services/catalog-relationship.service';

describe('MC-062 Dashboard Summary Counts and Draft Publish Guard', () => {
  it('computes accurate dashboard counts and blocks publishing incomplete draft mall or outlet', async (t) => {
    const city = new CityModel({
      name: 'Gurugram',
      cityCode: 101,
      state: 'Haryana',
      countryCode: 'IN',
      timezone: 'Asia/Kolkata',
      isActive: true,
    });
    const incompleteDraftMall = new MallModel({
      name: 'Draft Atrium',
      cityId: city._id,
      city: 'Gurugram',
      cityCode: 101,
      description: '',
      address: '',
      noOffloor: 0,
      floors: [],
      status: CATALOG_STATUSES.DRAFT,
    });
    const incompleteDraftShop = new ShopModel({
      name: 'Unfinished Boutique',
      city: 'Gurugram',
      mallId: incompleteDraftMall._id,
      mallName: 'Draft Atrium',
      floorNo: '',
      floorCodes: [],
      shopType: 'General',
      offerings: [],
      description: '',
      status: CATALOG_STATUSES.DRAFT,
    });

    const origCountCalls = {
      city: CityModel.countDocuments,
      mall: MallModel.countDocuments,
      shop: ShopModel.countDocuments,
      cat: CategoryModel.countDocuments,
      brand: BrandModel.countDocuments,
      mallFindById: MallModel.findById,
      shopFindById: ShopModel.findById,
    };

    t.after(() => {
      CityModel.countDocuments = origCountCalls.city;
      MallModel.countDocuments = origCountCalls.mall;
      ShopModel.countDocuments = origCountCalls.shop;
      CategoryModel.countDocuments = origCountCalls.cat;
      BrandModel.countDocuments = origCountCalls.brand;
      MallModel.findById = origCountCalls.mallFindById;
      ShopModel.findById = origCountCalls.shopFindById;
    });

    const docsByFilter = (list: Array<Record<string, unknown>>, f: Record<string, unknown>) =>
      list.filter((item) => {
        if (f.isActive && typeof f.isActive === 'object' && '$ne' in (f.isActive as object)) {
          return item.isActive !== false;
        }
        if (typeof f.status === 'string') return item.status === f.status;
        if (f.$or && Array.isArray(f.$or)) return true;
        return true;
      }).length;

    (CityModel as unknown as Record<string, unknown>).countDocuments = async (f: Record<string, unknown>) =>
      docsByFilter([{ isActive: true }], f);
    (MallModel as unknown as Record<string, unknown>).countDocuments = async (f: Record<string, unknown>) =>
      docsByFilter([{ status: CATALOG_STATUSES.ACTIVE }, { status: CATALOG_STATUSES.DRAFT }], f);
    (ShopModel as unknown as Record<string, unknown>).countDocuments = async (f: Record<string, unknown>) =>
      docsByFilter(
        [{ status: CATALOG_STATUSES.ACTIVE }, { status: CATALOG_STATUSES.DRAFT }, { status: CATALOG_STATUSES.ARCHIVED }],
        f,
      );
    (CategoryModel as unknown as Record<string, unknown>).countDocuments = async () => 4;
    (BrandModel as unknown as Record<string, unknown>).countDocuments = async () => 2;

    const summary = await getDashboardSummary();
    assert.equal(summary.cities.total, 1);
    assert.equal(summary.malls.draft, 1);
    assert.equal(summary.shops.draft, 1);
    assert.equal(summary.shops.archived, 1);
    assert.equal(summary.categories.active, 4);
    assert.equal(summary.brands.active, 2);

    const wrapOne = <T>(doc: T | null) => ({
      select: () => wrapOne(doc),
      lean: async () => doc,
      then: (res: (v: T | null) => unknown, rej?: (e: unknown) => unknown) =>
        Promise.resolve(doc).then(res, rej),
    });

    (MallModel as unknown as Record<string, unknown>).findById = () => wrapOne(incompleteDraftMall);
    (ShopModel as unknown as Record<string, unknown>).findById = () => wrapOne(incompleteDraftShop);

    await assert.rejects(
      () => updateMallAndSyncChildren(String(incompleteDraftMall._id), { status: CATALOG_STATUSES.ACTIVE }),
      (err: { statusCode?: number; message?: string }) =>
        err.statusCode === httpStatus.BAD_REQUEST && /publish draft mall/i.test(err.message || ''),
    );

    await assert.rejects(
      () => updateShopWithDiff(String(incompleteDraftShop._id), { status: CATALOG_STATUSES.ACTIVE }),
      (err: { statusCode?: number; message?: string }) =>
        err.statusCode === httpStatus.BAD_REQUEST && /publish draft outlet/i.test(err.message || ''),
    );
  });
});
