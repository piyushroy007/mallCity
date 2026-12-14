import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG_STATUSES,
  CUISINE_OPTIONS,
  formatCuisineLabel,
} from '@mallcity/shared';
import { BrandModel } from '../src/models/brand.model';
import { CategoryModel } from '../src/models/category.model';
import { CityModel } from '../src/models/city.model';
import { MallModel } from '../src/models/mall.model';
import { ShopModel } from '../src/models/shop.model';
import { listShops } from '../src/services/shop.service';

describe('MC-065 Dining Categories and Cuisine Filtering (P22)', () => {
  it('exposes CUISINE_OPTIONS and filters descendant dining outlets by cuisineIds', async (t) => {
    assert.ok(CUISINE_OPTIONS.some((c) => c.slug === 'italian'));
    assert.equal(formatCuisineLabel('north-indian'), 'North Indian');
    assert.equal(formatCuisineLabel('pan-asian'), 'Pan Asian');

    const city = new CityModel({
      name: 'Gurugram',
      cityCode: 101,
      state: 'Haryana',
      countryCode: 'IN',
      timezone: 'Asia/Kolkata',
      isActive: true,
    });
    const mall = new MallModel({
      name: 'MGF Metropolitan',
      cityId: city._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'MG Road',
      address: 'MG Road',
      mallImg: 'assets/images/m3.jpg',
      status: CATALOG_STATUSES.ACTIVE,
    });
    const diningRoot = new CategoryModel({
      name: 'Food and beverages',
      slug: 'food-and-beverages',
      isActive: true,
    });
    const restaurantCat = new CategoryModel({
      name: 'Restaurant',
      slug: 'restaurant',
      parentId: diningRoot._id,
      isActive: true,
    });

    const italianShop = new ShopModel({
      name: 'Garden Bistro',
      city: 'Gurugram',
      mallId: mall._id,
      mallName: 'MGF Metropolitan',
      floorNo: 'L2',
      floorCodes: ['L2'],
      shopType: 'Restaurant',
      offerings: [
        {
          categoryId: restaurantCat._id,
          categorySlug: 'restaurant',
          categoryName: 'Restaurant',
          audiences: [],
        },
      ],
      cuisineIds: ['Italian'],
      shopImg: 'assets/images/m3.jpg',
      description: 'Italian patio dining',
      status: CATALOG_STATUSES.ACTIVE,
    });
    const indianShop = new ShopModel({
      name: 'Sky Lounge',
      city: 'Gurugram',
      mallId: mall._id,
      mallName: 'MGF Metropolitan',
      floorNo: 'L2',
      floorCodes: ['L2'],
      shopType: 'Restaurant',
      offerings: [
        {
          categoryId: restaurantCat._id,
          categorySlug: 'restaurant',
          categoryName: 'Restaurant',
          audiences: [],
        },
      ],
      cuisineIds: ['north-indian'],
      shopImg: 'assets/images/m2.jpg',
      description: 'North Indian restaurant',
      status: CATALOG_STATUSES.ACTIVE,
    });

    await italianShop.validate();
    assert.deepEqual(italianShop.cuisineIds, ['italian']);

    const orig = {
      catFind: CategoryModel.find,
      cityFind: CityModel.find,
      mallFind: MallModel.find,
      shopFind: ShopModel.find,
      brandFindById: BrandModel.findById,
    };
    t.after(() => {
      CategoryModel.find = orig.catFind;
      CityModel.find = orig.cityFind;
      MallModel.find = orig.mallFind;
      ShopModel.find = orig.shopFind;
      BrandModel.findById = orig.brandFindById;
    });

    const wrapList = <T>(docs: T[]) => ({
      sort: () => wrapList(docs),
      select: () => wrapList(docs),
      lean: async () => docs,
      then: (res: (v: T[]) => unknown, rej?: (e: unknown) => unknown) =>
        Promise.resolve(docs).then(res, rej),
    });

    (CityModel as unknown as Record<string, unknown>).find = () => wrapList([city]);
    (MallModel as unknown as Record<string, unknown>).find = () => wrapList([mall]);
    (CategoryModel as unknown as Record<string, unknown>).find = () =>
      wrapList([diningRoot, restaurantCat]);
    (BrandModel as unknown as Record<string, unknown>).findById = () => wrapList([]);
    (ShopModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) => {
      const clauses = Array.isArray(f.$and) ? (f.$and as Array<Record<string, unknown>>) : [f];
      const matches = [italianShop, indianShop].filter((s) =>
        clauses.every((c) => {
          if (c.cuisineIds && typeof c.cuisineIds === 'object') {
            const want = (c.cuisineIds as { $in?: string[] }).$in || [];
            return (s.cuisineIds || []).some((cid) => want.includes(cid));
          }
          return true;
        }),
      );
      return wrapList(matches);
    };

    const filtered = await listShops({
      category: 'food-and-beverages',
      cuisine: ['italian'],
    });
    assert.deepEqual(
      filtered.map((s) => s.name),
      ['Garden Bistro'],
    );
  });
});
