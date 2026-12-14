import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { CATALOG_STATUSES } from '@mallcity/shared';
import { BrandDocument, BrandModel } from '../src/models/brand.model';
import { CategoryModel } from '../src/models/category.model';
import { CityModel } from '../src/models/city.model';
import { MallModel } from '../src/models/mall.model';
import { ShopModel } from '../src/models/shop.model';
import {
  archiveBrandRecord,
  createBrandRecord,
  listBrandBranchesInCity,
  listBrands,
  restoreBrandRecord,
  updateBrandRecord,
} from '../src/services/brand.service';
import { ApiError } from '../src/utils/ApiError';

describe('MC-019 Brand schema, category defaults, and city-wide branch search', () => {
  it('validates BrandModel slug, aliases, defaultCategoryIds serialization, and indexes', async () => {
    const catId = new Types.ObjectId();
    const brand = new BrandModel({
      name: 'Nike',
      aliases: ['Nike India', 'nike'],
      logo: '/uploads/brands/nike.png',
      website: 'https://www.nike.com',
      defaultCategoryIds: [catId, catId],
    });

    await brand.validate();
    assert.equal(brand.slug, 'nike');
    assert.deepEqual(brand.aliases, ['Nike', 'Nike India']);
    assert.deepEqual(brand.normalizedAliases, ['nike', 'nike india']);
    assert.equal(brand.defaultCategoryIds.length, 1);
    assert.equal(brand.isActive, true);

    const json = brand.toJSON() as unknown as Record<string, unknown>;
    assert.deepEqual(json.defaultCategoryIds, [catId.toHexString()]);
    assert.equal('normalizedAliases' in json, false);

    const indexes = BrandModel.schema.indexes();
    const keys = indexes.map(([fields]) => JSON.stringify(fields));
    assert.equal(BrandModel.schema.path('slug').options.unique, true);
    assert.ok(keys.includes(JSON.stringify({ normalizedAliases: 1 })));
    assert.ok(keys.includes(JSON.stringify({ isActive: 1, name: 1 })));
  });

  it('validates defaultCategoryIds, updates logo without overwriting outlet overrides, and isolates city branches', async (t) => {
    const gurgaon = new CityModel({ name: 'Gurugram', cityCode: 101, state: 'Haryana', countryCode: 'IN' });
    const bengaluru = new CityModel({ name: 'Bengaluru', cityCode: 102, state: 'Karnataka', countryCode: 'IN' });
    await Promise.all([gurgaon.validate(), bengaluru.validate()]);
    const cities = [gurgaon, bengaluru];

    const clothing = new CategoryModel({ name: 'Clothing', slug: 'clothing' });
    const footwear = new CategoryModel({ name: 'Footwear', slug: 'footwear' });
    await Promise.all([clothing.validate(), footwear.validate()]);
    const categories = [clothing, footwear];

    const ambience = new MallModel({
      name: 'Ambience Mall',
      cityId: gurgaon._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'NH 48 mall',
      noOffloor: 4,
      address: 'NH 48, Gurgaon',
      location: { type: 'Point', coordinates: [77.0972, 28.5048] },
      mallImg: 'assets/images/m2.jpg',
      status: CATALOG_STATUSES.ACTIVE,
    });
    const mgf = new MallModel({
      name: 'MGF Metropolitan',
      cityId: gurgaon._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'MG Road mall',
      noOffloor: 3,
      address: 'MG Road, Gurgaon',
      mallImg: 'assets/images/m3.jpg',
      status: CATALOG_STATUSES.ACTIVE,
    });
    const orion = new MallModel({
      name: 'Orion Mall',
      cityId: bengaluru._id,
      city: 'Bengaluru',
      cityCode: 102,
      description: 'Rajajinagar mall',
      noOffloor: 4,
      address: 'Brigade Gateway, Bengaluru',
      mallImg: 'assets/images/m1.jpg',
      status: CATALOG_STATUSES.ACTIVE,
    });
    await Promise.all([ambience.validate(), mgf.validate(), orion.validate()]);
    const malls = [ambience, mgf, orion];

    const brands: BrandDocument[] = [];
    const shops: Array<Record<string, unknown>> = [];

    const origCityFind = CityModel.find;
    const origCityFindOne = CityModel.findOne;
    const origCityFindById = CityModel.findById;
    const origCatFind = CategoryModel.find;
    const origMallFind = MallModel.find;
    const origBrandFind = BrandModel.find;
    const origBrandFindOne = BrandModel.findOne;
    const origBrandFindById = BrandModel.findById;
    const origBrandSave = BrandModel.prototype.save;
    const origShopFind = ShopModel.find;

    t.after(() => {
      CityModel.find = origCityFind;
      CityModel.findOne = origCityFindOne;
      CityModel.findById = origCityFindById;
      CategoryModel.find = origCatFind;
      MallModel.find = origMallFind;
      BrandModel.find = origBrandFind;
      BrandModel.findOne = origBrandFindOne;
      BrandModel.findById = origBrandFindById;
      BrandModel.prototype.save = origBrandSave;
      ShopModel.find = origShopFind;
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
        const actual = doc[key];
        if (expected && typeof expected === 'object' && !(expected instanceof RegExp) && !(expected instanceof Types.ObjectId)) {
          const ops = expected as Record<string, unknown>;
          if ('$exists' in ops && (actual !== undefined) !== Boolean(ops.$exists)) return false;
          if ('$ne' in ops && String(actual) === String(ops.$ne)) return false;
          if ('$in' in ops && Array.isArray(ops.$in)) {
            const hit = ops.$in.some((c) =>
              c instanceof RegExp
                ? typeof actual === 'string' && c.test(actual)
                : String(c) === String(actual),
            );
            if (!hit) return false;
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

    (CityModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(cities.filter((c) => matches(c as unknown as Record<string, unknown>, f)));
    (CityModel as unknown as Record<string, unknown>).findOne = async (f: Record<string, unknown>) =>
      cities.find((c) => matches(c as unknown as Record<string, unknown>, f)) ?? null;
    (CityModel as unknown as Record<string, unknown>).findById = async (id: unknown) =>
      cities.find((c) => String(c._id) === String(id)) ?? null;
    (CategoryModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(categories.filter((c) => matches(c as unknown as Record<string, unknown>, f)));
    (MallModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(malls.filter((m) => matches(m as unknown as Record<string, unknown>, f)));
    (BrandModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(brands.filter((b) => matches(b as unknown as Record<string, unknown>, f)));
    (BrandModel as unknown as Record<string, unknown>).findOne = async (f: Record<string, unknown>) =>
      brands.find((b) => matches(b as unknown as Record<string, unknown>, f)) ?? null;
    (BrandModel as unknown as Record<string, unknown>).findById = async (id: unknown) =>
      brands.find((b) => String(b._id) === String(id)) ?? null;
    BrandModel.prototype.save = async function () {
      const idx = brands.findIndex((b) => String(b._id) === String(this._id));
      if (idx === -1) brands.push(this as BrandDocument);
      return this;
    };
    (ShopModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(shops.filter((s) => matches(s, f)));

    // Reject unknown defaultCategoryIds.
    await assert.rejects(
      () => createBrandRecord({ name: 'Nike', defaultCategoryIds: [new Types.ObjectId().toHexString()] }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 404,
    );

    const zara = await createBrandRecord({
      name: 'Zara',
      aliases: ['ZARA India'],
      logo: '/uploads/brands/zara-v1.png',
      defaultCategoryIds: [clothing.id, footwear.id],
    });
    assert.equal(zara.slug, 'zara');

    // Duplicate slug rejected with 409.
    await assert.rejects(
      () => createBrandRecord({ name: 'Zara' }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    // Attach two Gurgaon outlets, one archived Gurgaon outlet, and one Bengaluru outlet.
    shops.push(
      {
        _id: new Types.ObjectId(),
        name: 'Zara',
        mallId: ambience._id,
        mallName: ambience.name,
        city: 'Gurugram',
        brandId: zara._id,
        contactNumber: '+91-124-1111111',
        status: CATALOG_STATUSES.ACTIVE,
        toJSON() { return { ...this, id: String(this._id), mallId: String(this.mallId), brandId: String(this.brandId) }; },
      },
      {
        _id: new Types.ObjectId(),
        name: 'Zara',
        mallId: mgf._id,
        mallName: mgf.name,
        city: 'Gurugram',
        brandId: zara._id,
        contactNumber: '+91-124-2222222',
        status: CATALOG_STATUSES.ACTIVE,
        toJSON() { return { ...this, id: String(this._id), mallId: String(this.mallId), brandId: String(this.brandId) }; },
      },
      {
        _id: new Types.ObjectId(),
        name: 'Zara Archived',
        mallId: ambience._id,
        mallName: ambience.name,
        city: 'Gurugram',
        brandId: zara._id,
        status: CATALOG_STATUSES.ARCHIVED,
        toJSON() { return { ...this, id: String(this._id), mallId: String(this.mallId), brandId: String(this.brandId) }; },
      },
      {
        _id: new Types.ObjectId(),
        name: 'Zara',
        mallId: orion._id,
        mallName: orion.name,
        city: 'Bengaluru',
        brandId: zara._id,
        contactNumber: '+91-80-3333333',
        status: CATALOG_STATUSES.ACTIVE,
        toJSON() { return { ...this, id: String(this._id), mallId: String(this.mallId), brandId: String(this.brandId) }; },
      },
    );

    // Updating brand logo preserves independent outlet contacts.
    const updatedZara = await updateBrandRecord(zara.id, { logo: '/uploads/brands/zara-v2.png' });
    assert.equal(updatedZara.logo, '/uploads/brands/zara-v2.png');
    assert.equal(shops[0].contactNumber, '+91-124-1111111');
    assert.equal(shops[1].contactNumber, '+91-124-2222222');

    // City-wide branch search via Gurgaon alias returns only the 2 active Gurgaon branches.
    const branchResult = await listBrandBranchesInCity('Gurgaon', 'zara');
    assert.equal(branchResult.city.name, 'Gurugram');
    assert.equal(branchResult.brand.logo, '/uploads/brands/zara-v2.png');
    assert.equal(branchResult.branches.length, 2);
    assert.deepEqual(
      branchResult.branches.map((b) => b.mall.name),
      ['Ambience Mall', 'MGF Metropolitan'],
    );
    assert.equal(
      branchResult.branches[0].mall.directionsUrl,
      'https://www.google.com/maps/dir/?api=1&destination=28.5048,77.0972',
    );

    // Archive & restore brand visibility.
    await archiveBrandRecord(zara.id);
    assert.equal((await listBrands({ q: 'zara' })).length, 0);
    await restoreBrandRecord(zara.id);
    assert.equal((await listBrands({ q: 'zara' })).length, 1);
  });
});
