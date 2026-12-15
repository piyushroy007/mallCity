import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { CATALOG_STATUSES } from '@mallcity/shared';
import { BrandModel } from '../src/models/brand.model';
import { CategoryDocument, CategoryModel } from '../src/models/category.model';
import { CityModel } from '../src/models/city.model';
import { MallDocument, MallModel } from '../src/models/mall.model';
import { ShopDocument, ShopModel } from '../src/models/shop.model';
import { seedDefaultCategories } from '../src/services/category.service';
import {
  archiveShopRecord,
  createShopRecord,
  getShopDetail,
  listShops,
  restoreShopRecord,
  updateShopRecord,
} from '../src/services/shop.service';
import { ApiError } from '../src/utils/ApiError';

describe('MC-020 Shop schema, offerings $elemMatch, floor checks, move, and archive/restore', () => {
  it('omits default synthetic rating, normalizes floorCodes/contact/externalKey, and declares indexes without parallel arrays', async () => {
    const mallId = new Types.ObjectId();
    const brandId = new Types.ObjectId();
    const catId = new Types.ObjectId();

    const shop = new ShopModel({
      name: 'Nike',
      city: 'Gurugram',
      mallName: 'Ambience Mall',
      mallId,
      brandId,
      externalKey: '0042',
      shopNumber: '004',
      floorCodes: ['l1', 'g', 'L1'],
      zone: 'Atrium West',
      description: 'Sports footwear and apparel',
      shopType: 'Footwear',
      offerings: [
        { categoryId: catId, categorySlug: 'sports-shoes', categoryName: 'Sports shoes', audiences: ['MEN', 'KIDS'] },
        { categoryId: catId, categorySlug: 'sports-shoes', categoryName: 'Sports shoes', audiences: ['WOMEN'] },
      ],
      cuisineIds: ['North Indian'],
      shopImg: 'assets/images/m1.jpg',
      contactNumber: '0124-4001234',
    });

    await shop.validate();

    assert.equal(shop.rating, undefined, 'Must not generate a synthetic default rating');
    assert.equal(shop.slug, 'nike');
    assert.equal(shop.externalKey, '0042');
    assert.equal(shop.shopNumber, '004');
    assert.deepEqual(shop.floorCodes, ['L1', 'G']);
    assert.equal(shop.floorNo, 'L1');
    assert.equal(shop.contact?.phone, '0124-4001234');
    assert.equal(shop.offerings.length, 1);
    assert.deepEqual(shop.offerings[0].audiences, ['MEN', 'KIDS', 'WOMEN']);
    assert.deepEqual(shop.cuisineIds, ['north-indian']);
    assert.equal(shop.status, CATALOG_STATUSES.ACTIVE);

    const json = shop.toJSON() as unknown as Record<string, unknown>;
    assert.equal(json.mallId, mallId.toHexString());
    assert.equal(json.brandId, brandId.toHexString());
    assert.equal((json.offerings as Array<{ categoryId: string }>)[0].categoryId, catId.toHexString());
    assert.equal('rating' in json && json.rating !== undefined, false);

    const indexes = ShopModel.schema.indexes();
    const byKey = new Map(indexes.map(([fields, opts]) => [JSON.stringify(fields), opts ?? {}]));

    assert.equal((byKey.get(JSON.stringify({ mallId: 1, slug: 1 })) as { unique?: boolean }).unique, true);
    assert.equal((byKey.get(JSON.stringify({ mallId: 1, externalKey: 1 })) as { unique?: boolean }).unique, true);
    assert.ok(byKey.has(JSON.stringify({ mallId: 1, status: 1, name: 1, _id: 1 })));
    assert.ok(byKey.has(JSON.stringify({ mallId: 1, floorCodes: 1, name: 1 })));
    assert.ok(byKey.has(JSON.stringify({ mallId: 1, 'offerings.categoryId': 1, 'offerings.audiences': 1 })));
    assert.ok(byKey.has(JSON.stringify({ brandId: 1, status: 1, name: 1 })));
    // Parallel array fields floorCodes and offerings must NOT share a compound index.
    for (const [fields] of indexes) {
      const keys = Object.keys(fields);
      assert.equal(
        keys.includes('floorCodes') && keys.some((k) => k.startsWith('offerings')),
        false,
      );
    }
  });

  it('filters by exact floorCodes and $elemMatch category+audience, validates floors, moves malls, and archives/restores', async (t) => {
    const gurgaon = new CityModel({ name: 'Gurugram', cityCode: 101, state: 'Haryana', countryCode: 'IN', isActive: true });
    await gurgaon.validate();
    const cities = [gurgaon];

    const mallA = new MallModel({
      name: 'Ambience Mall',
      cityId: gurgaon._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'NH 48 mall',
      floors: [
        { code: 'G', name: 'Ground', order: 0 },
        { code: 'L1', name: 'First', order: 1 },
        { code: 'L2', name: 'Second', order: 2 },
        { code: 'L3', name: 'Third', order: 3 },
        { code: 'L11', name: 'Eleventh', order: 11 },
      ],
      address: 'NH 48, Gurgaon',
      location: { type: 'Point', coordinates: [77.0972, 28.5048] },
      mallImg: 'assets/images/m2.jpg',
      status: CATALOG_STATUSES.ACTIVE,
    });
    const mallB = new MallModel({
      name: 'Ardee Mall',
      cityId: gurgaon._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'Sector 52 mall',
      floors: [
        { code: 'G', name: 'Ground', order: 0 },
        { code: 'L2', name: 'Second', order: 2 },
        { code: 'B1', name: 'Basement 1', order: -1 },
      ],
      address: 'Sector 52, Gurgaon',
      mallImg: 'assets/images/m3.jpg',
      status: CATALOG_STATUSES.ACTIVE,
    });
    await Promise.all([mallA.validate(), mallB.validate()]);
    const malls: MallDocument[] = [mallA, mallB];

    const categories: CategoryDocument[] = [];
    const brands = [
      new BrandModel({ name: 'Nike', slug: 'nike', isActive: true }),
      new BrandModel({ name: 'Zara', slug: 'zara', isActive: true }),
    ];
    await Promise.all(brands.map((b) => b.validate()));
    const shops: ShopDocument[] = [];

    const origCityFind = CityModel.find;
    const origCityFindOne = CityModel.findOne;
    const origCityFindById = CityModel.findById;
    const origCatFind = CategoryModel.find;
    const origCatFindOne = CategoryModel.findOne;
    const origCatSave = CategoryModel.prototype.save;
    const origMallFind = MallModel.find;
    const origMallFindOne = MallModel.findOne;
    const origMallFindById = MallModel.findById;
    const origBrandFindById = BrandModel.findById;
    const origShopFind = ShopModel.find;
    const origShopFindOne = ShopModel.findOne;
    const origShopFindById = ShopModel.findById;
    const origShopSave = ShopModel.prototype.save;

    t.after(() => {
      CityModel.find = origCityFind;
      CityModel.findOne = origCityFindOne;
      CityModel.findById = origCityFindById;
      CategoryModel.find = origCatFind;
      CategoryModel.findOne = origCatFindOne;
      CategoryModel.prototype.save = origCatSave;
      MallModel.find = origMallFind;
      MallModel.findOne = origMallFindOne;
      MallModel.findById = origMallFindById;
      BrandModel.findById = origBrandFindById;
      ShopModel.find = origShopFind;
      ShopModel.findOne = origShopFindOne;
      ShopModel.findById = origShopFindById;
      ShopModel.prototype.save = origShopSave;
    });

    const matches = (doc: Record<string, unknown>, filter: Record<string, unknown>): boolean => {
      for (const [key, expected] of Object.entries(filter)) {
        if (key === '$and' && Array.isArray(expected)) {
          if (!expected.every((b) => matches(doc, b as Record<string, unknown>))) return false;
          continue;
        }
        if (key === '$or' && Array.isArray(expected)) {
          if (!expected.some((b) => matches(doc, b as Record<string, unknown>))) return false;
          continue;
        }
        if (key === 'offerings' && expected && typeof expected === 'object' && '$elemMatch' in expected) {
          const elemFilter = (expected as { $elemMatch: Record<string, unknown> }).$elemMatch;
          const offerings = Array.isArray(doc.offerings)
            ? (doc.offerings as Array<Record<string, unknown>>)
            : [];
          if (!offerings.some((off) => matches(off, elemFilter))) return false;
          continue;
        }

        const actual = doc[key];
        if (expected && typeof expected === 'object' && !(expected instanceof RegExp) && !(expected instanceof Types.ObjectId)) {
          const ops = expected as Record<string, unknown>;
          if ('$exists' in ops && (actual !== undefined) !== Boolean(ops.$exists)) return false;
          if ('$size' in ops && (!Array.isArray(actual) || actual.length !== ops.$size)) return false;
          if ('$ne' in ops && String(actual) === String(ops.$ne)) return false;
          if ('$in' in ops && Array.isArray(ops.$in)) {
            const inList = ops.$in as unknown[];
            if (Array.isArray(actual)) {
              const hit = actual.some((val) =>
                inList.some((c) =>
                  c instanceof RegExp ? c.test(String(val)) : String(c) === String(val),
                ),
              );
              if (!hit) return false;
            } else {
              const hit = inList.some((c) =>
                c instanceof RegExp
                  ? typeof actual === 'string' && c.test(actual)
                  : String(c) === String(actual),
              );
              if (!hit) return false;
            }
          }
          continue;
        }
        if (Array.isArray(actual)) {
          const hit = actual.some((item) =>
            expected instanceof RegExp ? expected.test(String(item)) : String(item) === String(expected),
          );
          if (!hit) return false;
          continue;
        }
        if (expected instanceof RegExp) {
          if (typeof actual !== 'string' || !expected.test(actual)) return false;
        } else if (expected instanceof Types.ObjectId) {
          if (!(actual instanceof Types.ObjectId) || !expected.equals(actual)) return false;
        } else if (actual !== expected) {
          return false;
        }
      }
      return true;
    };

    const wrapQuery = <T>(rows: T[]) => ({
      sort: () => wrapQuery(rows),
      select: () => wrapQuery(rows),
      lean: async () => rows,
      then: (resolve: (v: T[]) => void, reject?: (e: unknown) => void) =>
        Promise.resolve(rows).then(resolve, reject),
    });
    const wrapOne = <T>(row: T | null) => ({
      select: () => wrapOne(row),
      lean: async () => row,
      then: (resolve: (v: T | null) => void, reject?: (e: unknown) => void) =>
        Promise.resolve(row).then(resolve, reject),
    });

    (CityModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(cities.filter((c) => matches(c as unknown as Record<string, unknown>, f)));
    (CityModel as unknown as Record<string, unknown>).findOne = (f: Record<string, unknown>) =>
      wrapOne(cities.find((c) => matches(c as unknown as Record<string, unknown>, f)) ?? null);
    (CityModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(cities.find((c) => String(c._id) === String(id)) ?? null);

    (CategoryModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(categories.filter((c) => matches(c as unknown as Record<string, unknown>, f)));
    (CategoryModel as unknown as Record<string, unknown>).findOne = (f: Record<string, unknown>) =>
      wrapOne(categories.find((c) => matches(c as unknown as Record<string, unknown>, f)) ?? null);
    CategoryModel.prototype.save = async function () {
      const idx = categories.findIndex((c) => String(c._id) === String(this._id));
      if (idx === -1) categories.push(this as CategoryDocument);
      return this;
    };

    (MallModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(malls.filter((m) => matches(m as unknown as Record<string, unknown>, f)));
    (MallModel as unknown as Record<string, unknown>).findOne = (f: Record<string, unknown>) =>
      wrapOne(malls.find((m) => matches(m as unknown as Record<string, unknown>, f)) ?? null);
    (MallModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(malls.find((m) => String(m._id) === String(id)) ?? null);

    (BrandModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(brands.find((b) => String(b._id) === String(id)) ?? null);

    (ShopModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(shops.filter((s) => matches(s as unknown as Record<string, unknown>, f)));
    (ShopModel as unknown as Record<string, unknown>).findOne = (f: Record<string, unknown>) =>
      wrapOne(shops.find((s) => matches(s as unknown as Record<string, unknown>, f)) ?? null);
    (ShopModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(shops.find((s) => String(s._id) === String(id)) ?? null);
    ShopModel.prototype.save = async function () {
      const idx = shops.findIndex((s) => String(s._id) === String(this._id));
      if (idx === -1) shops.push(this as ShopDocument);
      return this;
    };

    await seedDefaultCategories();
    const sportsShoesCat = categories.find((c) => c.slug === 'sports-shoes')!;
    const sportswearCat = categories.find((c) => c.slug === 'sportswear')!;
    const footwearCat = categories.find((c) => c.slug === 'footwear')!;
    const clothingCat = categories.find((c) => c.slug === 'clothing')!;

    // Seed Mall directory fixture outlets in mallA.
    const nike = await createShopRecord({
      name: 'Nike',
      mallId: mallA.id,
      brandId: brands[0].id,
      externalKey: 'ext-nike-1',
      shopNumber: 'F-124',
      floorCodes: ['L1'],
      description: 'Sports shoes and sportswear',
      offerings: [
        { categoryId: sportsShoesCat.id, audiences: ['MEN', 'WOMEN', 'KIDS'] },
        { categoryId: sportswearCat.id, audiences: ['MEN', 'WOMEN'] },
      ],
    });
    const adidas = await createShopRecord({
      name: 'Adidas',
      mallId: mallA.id,
      externalKey: 'ext-adidas-1',
      shopNumber: 'T-312',
      floorCodes: ['L3'],
      description: 'Adult sports shoes',
      offerings: [
        { categoryId: sportsShoesCat.id, audiences: ['MEN', 'WOMEN'] },
      ],
    });
    const bata = await createShopRecord({
      name: 'Bata',
      mallId: mallA.id,
      floorCodes: ['G'],
      description: 'Family footwear',
      offerings: [
        { categoryId: footwearCat.id, audiences: ['MEN', 'WOMEN', 'KIDS'] },
      ],
    });
    const zara = await createShopRecord({
      name: 'Zara',
      mallId: mallA.id,
      brandId: brands[1].id,
      floorCodes: ['L2'],
      description: 'Adult shoes and family clothing',
      offerings: [
        { categoryId: footwearCat.id, audiences: ['MEN', 'WOMEN'] },
        { categoryId: clothingCat.id, audiences: ['MEN', 'WOMEN', 'KIDS'] },
      ],
    });
    const rooftopStore = await createShopRecord({
      name: 'Sky Lounge',
      mallId: mallA.id,
      floorCodes: ['L11'],
      shopType: 'Restaurant',
      description: 'Level 11 dining',
    });
    const multiFloor = await createShopRecord({
      name: 'Lifestyle',
      mallId: mallA.id,
      floorCodes: ['G', 'L1'],
      shopType: 'Clothing',
      description: 'Two-floor anchor store',
    });

    // Reject foreign floor code owned by mallB (B1) when creating in mallA.
    await assert.rejects(
      () =>
        createShopRecord({
          name: 'Bad Floor Shop',
          mallId: mallA.id,
          floorCodes: ['B1'],
          shopType: 'Clothing',
          description: 'Wrong mall floor',
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 400,
    );

    // Reject duplicate externalKey within the same mall.
    await assert.rejects(
      () =>
        createShopRecord({
          name: 'Nike Copy',
          mallId: mallA.id,
          externalKey: 'ext-nike-1',
          floorCodes: ['L1'],
          shopType: 'Footwear',
          description: 'Dup external key',
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    // E2E-P10: L1 matches Nike + Lifestyle (once) and does NOT match L11 (Sky Lounge).
    const l1Shops = await listShops({ mallId: mallA.id, floor: 'L1' });
    assert.deepEqual(l1Shops.map((s) => s.name).sort(), ['Lifestyle', 'Nike']);
    assert.equal(rooftopStore.floorCodes?.[0], 'L11');

    // E2E-P11: Shoes alias expands Footwear + Sports shoes -> Nike, Adidas, Bata, Zara.
    const shoeShops = await listShops({ mallId: mallA.id, category: 'Shoes' });
    assert.deepEqual(shoeShops.map((s) => s.name).sort(), ['Adidas', 'Bata', 'Nike', 'Zara']);

    // E2E-P11: Shoes + L3 -> only Adidas.
    const l3Shoes = await listShops({ mallId: mallA.id, category: 'Shoes', floor: 'L3' });
    assert.deepEqual(l3Shoes.map((s) => s.name), ['Adidas']);

    // E2E-P12: Shoes + KIDS -> only Nike and Bata (Zara has adult shoes + kids clothes only!).
    const kidsShoes = await listShops({ mallId: mallA.id, category: 'Shoes', audience: 'KIDS' });
    assert.deepEqual(kidsShoes.map((s) => s.name).sort(), ['Bata', 'Nike']);

    // E2E-P12 multi-category OR + comma-separated params -> Shoes OR Clothing + KIDS includes Zara cleanly.
    const kidsShoesOrClothing = await listShops({
      mallId: mallA.id,
      category: ['footwear', 'clothing'],
      audience: 'KIDS',
    });
    assert.deepEqual(kidsShoesOrClothing.map((s) => s.name).sort(), ['Bata', 'Nike', 'Zara']);

    const commaFiltered = await listShops({
      mallId: mallA.id,
      category: 'sports-shoes,clothing',
      audience: 'WOMEN,KIDS',
    });
    assert.deepEqual(commaFiltered.map((s) => s.name).sort(), ['Adidas', 'Nike', 'Zara']);

    // Detail endpoint includes mall, brand, and directionsUrl.
    const detail = await getShopDetail(nike.id);
    assert.equal(detail.mall?.name, 'Ambience Mall');
    assert.equal(detail.brand?.name, 'Nike');
    assert.equal(
      detail.directionsUrl,
      'https://www.google.com/maps/dir/?api=1&destination=28.5048,77.0972',
    );

    // Move Zara to mallB (L2 exists in mallB) and check mallName syncs.
    const movedZara = await updateShopRecord(zara.id, { mallId: mallB.id, floorCodes: ['L2'] });
    assert.equal(movedZara.mallName, 'Ardee Mall');
    assert.equal(String(movedZara.mallId), mallB.id);

    // Archive Nike -> records previousStatus, hides from list/detail, restores cleanly.
    const archivedNike = await archiveShopRecord(nike.id);
    assert.equal(archivedNike.status, CATALOG_STATUSES.ARCHIVED);
    assert.equal(archivedNike.previousStatus, CATALOG_STATUSES.ACTIVE);

    assert.equal(
      (await listShops({ mallId: mallA.id, category: 'Shoes', audience: 'KIDS' })).map((s) => s.name).join(','),
      'Bata',
    );
    await assert.rejects(
      () => getShopDetail(nike.id),
      (err: unknown) => err instanceof ApiError && err.statusCode === 404,
    );

    const restoredNike = await restoreShopRecord(nike.id);
    assert.equal(restoredNike.status, CATALOG_STATUSES.ACTIVE);
    assert.equal(restoredNike.previousStatus, undefined);
    assert.equal(adidas.status, CATALOG_STATUSES.ACTIVE);
    assert.equal(bata.status, CATALOG_STATUSES.ACTIVE);
    assert.equal(multiFloor.floorCodes?.length, 2);
  });
});
