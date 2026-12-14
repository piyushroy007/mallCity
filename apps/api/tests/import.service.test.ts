import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { CATALOG_STATUSES } from '@mallcity/shared';
import { BrandModel } from '../src/models/brand.model';
import { CategoryModel } from '../src/models/category.model';
import { CityModel } from '../src/models/city.model';
import { MallModel } from '../src/models/mall.model';
import { ShopDocument, ShopModel } from '../src/models/shop.model';
import {
  commitMallOutletImport,
  generateMallImportTemplate,
  parseHoursOverride,
  parseImportFileBuffer,
  previewMallOutletImport,
} from '../src/services/import.service';

describe('MC-033 Bulk CSV/XLSX Import Template, Validation, and Idempotent Commit', () => {
  it('parses CSV & XLSX templates and rejects wrong-mall, unknown-floor, and malformed-hours rows', async (t) => {
    const city = new CityModel({
      name: 'Gurugram',
      cityCode: 101,
      state: 'Haryana',
      countryCode: 'IN',
      timezone: 'Asia/Kolkata',
      isActive: true,
    });
    const mall = new MallModel({
      name: 'Ambience Mall',
      slug: 'ambience-mall',
      cityId: city._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'NH 48 destination',
      address: 'NH 48',
      mallImg: 'assets/images/m2.jpg',
      floors: [
        { code: 'G', name: 'Ground', order: 0 },
        { code: 'L1', name: 'First', order: 1 },
      ],
      status: CATALOG_STATUSES.ACTIVE,
    });
    const clothingCat = new CategoryModel({ name: 'Clothing', slug: 'clothing', isActive: true });
    const existingShop = new ShopModel({
      name: 'Zara',
      slug: 'zara',
      externalKey: 'ambience-mall-zara',
      city: 'Gurugram',
      mallId: mall._id,
      mallName: 'Ambience Mall',
      shopNumber: 'G-10',
      floorNo: 'G',
      floorCodes: ['G'],
      shopType: 'Clothing',
      offerings: [
        {
          categoryId: clothingCat._id,
          categorySlug: 'clothing',
          categoryName: 'Clothing',
          audiences: ['MEN', 'WOMEN'],
        },
      ],
      description: 'Apparel store',
      contactNumber: '0124-111111',
      contact: { phone: '0124-111111' },
      status: CATALOG_STATUSES.ACTIVE,
    });

    const malls = [mall];
    const shops: ShopDocument[] = [existingShop as unknown as ShopDocument];
    const cats = [clothingCat];

    const wrapOne = <T>(doc: T | null) => ({
      select: () => wrapOne(doc),
      lean: async () => doc,
      then: (res: (v: T | null) => unknown, rej?: (e: unknown) => unknown) =>
        Promise.resolve(doc).then(res, rej),
    });

    const wrapList = <T>(docs: T[]) => ({
      sort: () => wrapList(docs),
      select: () => wrapList(docs),
      lean: async () => docs,
      then: (res: (v: T[]) => unknown, rej?: (e: unknown) => unknown) =>
        Promise.resolve(docs).then(res, rej),
    });

    const origMallFindById = MallModel.findById;
    const origMallFindOne = MallModel.findOne;
    const origCityFindById = CityModel.findById;
    const origCityFindOne = CityModel.findOne;
    const origCatFind = CategoryModel.find;
    const origBrandFind = BrandModel.find;
    const origBrandFindById = BrandModel.findById;
    const origShopFind = ShopModel.find;
    const origShopFindById = ShopModel.findById;
    const origShopFindOne = ShopModel.findOne;
    const origShopSave = ShopModel.prototype.save;
    const origShopValidate = ShopModel.prototype.validate;

    t.after(() => {
      MallModel.findById = origMallFindById;
      MallModel.findOne = origMallFindOne;
      CityModel.findById = origCityFindById;
      CityModel.findOne = origCityFindOne;
      CategoryModel.find = origCatFind;
      BrandModel.find = origBrandFind;
      BrandModel.findById = origBrandFindById;
      ShopModel.find = origShopFind;
      ShopModel.findById = origShopFindById;
      ShopModel.findOne = origShopFindOne;
      ShopModel.prototype.save = origShopSave;
      ShopModel.prototype.validate = origShopValidate;
    });

    (MallModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(malls.find((m) => String(m._id) === String(id)) ?? null);
    (MallModel as unknown as Record<string, unknown>).findOne = () => wrapOne(mall);
    (CityModel as unknown as Record<string, unknown>).findById = () => wrapOne(city);
    (CityModel as unknown as Record<string, unknown>).findOne = () => wrapOne(city);
    (CategoryModel as unknown as Record<string, unknown>).find = () => wrapList(cats);
    (BrandModel as unknown as Record<string, unknown>).find = () => wrapList([]);
    (BrandModel as unknown as Record<string, unknown>).findById = () => wrapOne(null);
    (ShopModel as unknown as Record<string, unknown>).find = () => wrapList(shops);
    (ShopModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(shops.find((s) => String(s._id) === String(id)) ?? null);
    (ShopModel as unknown as Record<string, unknown>).findOne = (filter: Record<string, unknown>) => {
      const excl = (filter._id as { $ne?: Types.ObjectId } | undefined)?.$ne;
      const found = shops.find((s) => {
        if (excl && String(s._id) === String(excl)) return false;
        if (filter.slug && s.slug === filter.slug) return true;
        if (filter.externalKey && s.externalKey === filter.externalKey) return true;
        return false;
      });
      return wrapOne(found ?? null);
    };
    ShopModel.prototype.validate = async function () {
      return undefined as never;
    };
    ShopModel.prototype.save = async function () {
      if (!shops.some((s) => String(s._id) === String(this._id))) {
        shops.push(this as unknown as ShopDocument);
      }
      return this;
    };

    // Hours helper check
    assert.ok(parseHoursOverride('MON 25:00-26:00').error);
    assert.equal(parseHoursOverride('MON 10:00-22:00').schedule?.[0]?.day, 'MON');

    // XLSX & CSV template round-trip
    const xlsxTpl = await generateMallImportTemplate(String(mall._id), 'xlsx');
    assert.ok(xlsxTpl.filename.endsWith('.xlsx'));
    const roundTripRows = await parseImportFileBuffer(xlsxTpl.buffer, xlsxTpl.filename);
    assert.equal(roundTripRows.length, 1);
    assert.equal(roundTripRows[0].externalKey, 'ambience-mall-zara');

    // Mixed CSV preview (1 UNCHANGED, 1 CREATE, 3 ERRORS: wrong mall, unknown floor, bad hours)
    const mixedCsv = [
      'externalKey,mallSlug,name,brandSlug,shopNumber,floorCodes,zone,categorySlugs,audiences,phone,email,status,hoursOverride,description',
      'ambience-mall-zara,ambience-mall,Zara,,G-10,G,,clothing,MEN;WOMEN,0124-111111,,ACTIVE,,Apparel store',
      'ambience-mall-new-brand,ambience-mall,New Brand,,L1-20,L1,West,clothing,MEN,0124-222222,,ACTIVE,MON 10:00-22:00,Brand new shop',
      'wrong-mall-row,mgf-metropolitan,Wrong Mall Store,,,G,,clothing,MEN,,,,',
      'bad-floor-row,ambience-mall,Bad Floor Store,,,Z99,,clothing,MEN,,,,',
      'bad-hours-row,ambience-mall,Bad Hours Store,,,G,,clothing,MEN,,,ACTIVE,BAD_HOURS,',
    ].join('\r\n');

    const parsedMixed = await parseImportFileBuffer(Buffer.from(mixedCsv, 'utf8'), 'test.csv');
    const preview = await previewMallOutletImport(String(mall._id), parsedMixed);
    assert.equal(preview.totalRows, 5);
    assert.equal(preview.unchangedCount, 1);
    assert.equal(preview.createCount, 1);
    assert.equal(preview.errorCount, 3);

    // Clean CSV: 1 UPDATE (Zara phone), 1 CREATE (Birkenstock) + idempotent double commit
    const cleanCsv = [
      'externalKey,mallSlug,name,brandSlug,shopNumber,floorCodes,zone,categorySlugs,audiences,phone,email,status,hoursOverride,description',
      'ambience-mall-zara,ambience-mall,Zara,,G-10,G,,clothing,MEN;WOMEN,0124-999999,,ACTIVE,,Apparel store',
      'ambience-mall-birkenstock,ambience-mall,Birkenstock,,L1-22,L1,West,clothing,MEN;KIDS,0124-333333,,ACTIVE,,Footwear and apparel',
    ].join('\r\n');
    const parsedClean = await parseImportFileBuffer(Buffer.from(cleanCsv, 'utf8'), 'clean.csv');

    const commit1 = await commitMallOutletImport(String(mall._id), parsedClean);
    assert.equal(commit1.createdCount, 1);
    assert.equal(commit1.updatedCount, 1);
    assert.equal(commit1.unchangedCount, 0);

    // Idempotent second run changes zero rows
    const commit2 = await commitMallOutletImport(String(mall._id), parsedClean);
    assert.equal(commit2.createdCount, 0);
    assert.equal(commit2.updatedCount, 0);
    assert.equal(commit2.unchangedCount, 2);
  });
});
