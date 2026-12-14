import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { seedCatalogFixtures } from '../src/fixtures/gurgaon.fixtures';
import { BrandDocument, BrandModel } from '../src/models/brand.model';
import { CategoryDocument, CategoryModel } from '../src/models/category.model';
import { CityDocument, CityModel } from '../src/models/city.model';
import { MallDocument, MallModel } from '../src/models/mall.model';
import { ShopDocument, ShopModel } from '../src/models/shop.model';
import { listBrandBranchesInCity } from '../src/services/brand.service';
import { listCities } from '../src/services/city.service';
import { listMalls } from '../src/services/mall.service';
import { listShops } from '../src/services/shop.service';

describe('MC-023 Gurgaon deterministic fixtures, idempotency, and directory queries', () => {
  it('seeds idempotently without duplicates and supports directory fixture filter scenarios', async (t) => {
    const cities: CityDocument[] = [];
    const categories: CategoryDocument[] = [];
    const brands: BrandDocument[] = [];
    const malls: MallDocument[] = [];
    const shops: ShopDocument[] = [];

    const orig = {
      cityFind: CityModel.find,
      cityFindOne: CityModel.findOne,
      cityFindById: CityModel.findById,
      citySave: CityModel.prototype.save,
      cityDel: CityModel.deleteMany,
      catFind: CategoryModel.find,
      catFindOne: CategoryModel.findOne,
      catSave: CategoryModel.prototype.save,
      catDel: CategoryModel.deleteMany,
      brandFind: BrandModel.find,
      brandFindOne: BrandModel.findOne,
      brandFindById: BrandModel.findById,
      brandSave: BrandModel.prototype.save,
      brandDel: BrandModel.deleteMany,
      mallFind: MallModel.find,
      mallFindOne: MallModel.findOne,
      mallFindById: MallModel.findById,
      mallSave: MallModel.prototype.save,
      mallDel: MallModel.deleteMany,
      shopFind: ShopModel.find,
      shopFindOne: ShopModel.findOne,
      shopSave: ShopModel.prototype.save,
      shopDel: ShopModel.deleteMany,
    };

    t.after(() => {
      CityModel.find = orig.cityFind;
      CityModel.findOne = orig.cityFindOne;
      CityModel.findById = orig.cityFindById;
      CityModel.prototype.save = orig.citySave;
      CityModel.deleteMany = orig.cityDel;
      CategoryModel.find = orig.catFind;
      CategoryModel.findOne = orig.catFindOne;
      CategoryModel.prototype.save = orig.catSave;
      CategoryModel.deleteMany = orig.catDel;
      BrandModel.find = orig.brandFind;
      BrandModel.findOne = orig.brandFindOne;
      BrandModel.findById = orig.brandFindById;
      BrandModel.prototype.save = orig.brandSave;
      BrandModel.deleteMany = orig.brandDel;
      MallModel.find = orig.mallFind;
      MallModel.findOne = orig.mallFindOne;
      MallModel.findById = orig.mallFindById;
      MallModel.prototype.save = orig.mallSave;
      MallModel.deleteMany = orig.mallDel;
      ShopModel.find = orig.shopFind;
      ShopModel.findOne = orig.shopFindOne;
      ShopModel.prototype.save = orig.shopSave;
      ShopModel.deleteMany = orig.shopDel;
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
          if ('$ne' in ops && String(actual) === String(ops.$ne)) return false;
          if ('$in' in ops && Array.isArray(ops.$in)) {
            const inList = ops.$in as unknown[];
            const hit = Array.isArray(actual)
              ? actual.some((val) =>
                  inList.some((c) => (c instanceof RegExp ? c.test(String(val)) : String(c) === String(val))),
                )
              : inList.some((c) =>
                  c instanceof RegExp ? typeof actual === 'string' && c.test(actual) : String(c) === String(actual),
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
          if (String(actual) !== String(expected)) return false;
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
    CityModel.prototype.save = async function () {
      const idx = cities.findIndex((c) => String(c._id) === String(this._id));
      if (idx === -1) cities.push(this as CityDocument);
      return this;
    };
    (CityModel as unknown as Record<string, unknown>).deleteMany = async () => {
      cities.length = 0;
      return { deletedCount: 0 };
    };

    (CategoryModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(categories.filter((c) => matches(c as unknown as Record<string, unknown>, f)));
    (CategoryModel as unknown as Record<string, unknown>).findOne = (f: Record<string, unknown>) =>
      wrapOne(categories.find((c) => matches(c as unknown as Record<string, unknown>, f)) ?? null);
    CategoryModel.prototype.save = async function () {
      const idx = categories.findIndex((c) => String(c._id) === String(this._id));
      if (idx === -1) categories.push(this as CategoryDocument);
      return this;
    };
    (CategoryModel as unknown as Record<string, unknown>).deleteMany = async () => {
      categories.length = 0;
      return { deletedCount: 0 };
    };

    (BrandModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(brands.filter((b) => matches(b as unknown as Record<string, unknown>, f)));
    (BrandModel as unknown as Record<string, unknown>).findOne = (f: Record<string, unknown>) =>
      wrapOne(brands.find((b) => matches(b as unknown as Record<string, unknown>, f)) ?? null);
    (BrandModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(brands.find((b) => String(b._id) === String(id)) ?? null);
    BrandModel.prototype.save = async function () {
      const idx = brands.findIndex((b) => String(b._id) === String(this._id));
      if (idx === -1) brands.push(this as BrandDocument);
      return this;
    };
    (BrandModel as unknown as Record<string, unknown>).deleteMany = async () => {
      brands.length = 0;
      return { deletedCount: 0 };
    };

    (MallModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(malls.filter((m) => matches(m as unknown as Record<string, unknown>, f)));
    (MallModel as unknown as Record<string, unknown>).findOne = (f: Record<string, unknown>) =>
      wrapOne(malls.find((m) => matches(m as unknown as Record<string, unknown>, f)) ?? null);
    (MallModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(malls.find((m) => String(m._id) === String(id)) ?? null);
    MallModel.prototype.save = async function () {
      const idx = malls.findIndex((m) => String(m._id) === String(this._id));
      if (idx === -1) malls.push(this as MallDocument);
      return this;
    };
    (MallModel as unknown as Record<string, unknown>).deleteMany = async () => {
      malls.length = 0;
      return { deletedCount: 0 };
    };

    (ShopModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(shops.filter((s) => matches(s as unknown as Record<string, unknown>, f)));
    (ShopModel as unknown as Record<string, unknown>).findOne = (f: Record<string, unknown>) =>
      wrapOne(shops.find((s) => matches(s as unknown as Record<string, unknown>, f)) ?? null);
    ShopModel.prototype.save = async function () {
      const idx = shops.findIndex((s) => String(s._id) === String(this._id));
      if (idx === -1) shops.push(this as ShopDocument);
      return this;
    };
    (ShopModel as unknown as Record<string, unknown>).deleteMany = async () => {
      shops.length = 0;
      return { deletedCount: 0 };
    };

    const firstRun = await seedCatalogFixtures({ referenceDate: new Date('2026-12-14T10:00:00Z') });
    const countsAfterFirst = {
      cities: cities.length,
      categories: categories.length,
      brands: brands.length,
      malls: malls.length,
      shops: shops.length,
    };

    // Second run must update idempotently with zero duplicate documents.
    await seedCatalogFixtures({ referenceDate: new Date('2026-12-14T10:00:00Z') });
    assert.deepEqual(
      {
        cities: cities.length,
        categories: categories.length,
        brands: brands.length,
        malls: malls.length,
        shops: shops.length,
      },
      countsAfterFirst,
    );

    // Public cities exclude inactive pilot city; alias "Gurgaon" resolves to Gurugram.
    const publicCities = await listCities({ q: 'Gurgaon' });
    assert.equal(publicCities.length, 1);
    assert.equal(publicCities[0].name, 'Gurugram');

    // Public Gurgaon malls exclude Draft Heritage Plaza.
    const gurgaonMalls = await listMalls({ cityId: firstRun.cityIds.gurugram });
    assert.deepEqual(
      gurgaonMalls.map((m) => m.name).sort(),
      ['Ambience Mall', 'Ardee Mall', 'MGF Metropolitan'],
    );
    assert.equal(
      gurgaonMalls.find((m) => m.name === 'MGF Metropolitan')?.noOffloor,
      3,
    );

    const ambienceId = firstRun.mallIds['ambience-gurgaon'];

    // Mall directory fixture assertions (doc/requirements.md Section 4):
    const shoesOnly = await listShops({ mallId: ambienceId, category: 'Shoes' });
    assert.deepEqual(shoesOnly.map((s) => s.name).sort(), ['Adidas', 'Bata', 'Nike', 'Zara']);

    const level3Only = await listShops({ mallId: ambienceId, floor: 'L3' });
    assert.deepEqual(level3Only.map((s) => s.name).sort(), ['Adidas', 'Croma', 'KFC']);

    const level3Shoes = await listShops({ mallId: ambienceId, floor: 'L3', category: 'Shoes' });
    assert.deepEqual(level3Shoes.map((s) => s.name), ['Adidas']);

    const kidsShoes = await listShops({ mallId: ambienceId, category: 'Shoes', audience: 'KIDS' });
    assert.deepEqual(kidsShoes.map((s) => s.name).sort(), ['Bata', 'Nike']);

    const level1Only = await listShops({ mallId: ambienceId, floor: 'L1' });
    assert.equal(level1Only.some((s) => s.name === 'Sky Lounge'), false);
    assert.equal(level1Only.filter((s) => s.name === 'Lifestyle').length, 1);

    // City-wide brand search for Zara returns Ambience + MGF in Gurugram (excluding Bengaluru & archived).
    const zaraBranches = await listBrandBranchesInCity(firstRun.cityIds.gurugram, 'zara');
    assert.deepEqual(
      zaraBranches.branches.map((b) => b.mall.name).sort(),
      ['Ambience Mall', 'MGF Metropolitan'],
    );

    // Production guard blocks --reset without --force.
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    await assert.rejects(() => seedCatalogFixtures({ reset: true }), /Refusing --reset/);
    process.env.NODE_ENV = prevEnv;
  });
});
