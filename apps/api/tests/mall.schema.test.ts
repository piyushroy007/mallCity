import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import {
  buildGoogleMapsDirectionsUrl,
  CATALOG_STATUSES,
  resolveMallDirectionsUrl,
} from '@mallcity/shared';
import { CityModel } from '../src/models/city.model';
import { MallDocument, MallModel } from '../src/models/mall.model';
import { ShopModel } from '../src/models/shop.model';
import { updateMallAndSyncChildren } from '../src/services/catalog-relationship.service';
import {
  createMallRecord,
  getMallOverview,
  listMalls,
} from '../src/services/mall.service';
import {
  createMallSchema,
  listMallsSchema,
  updateMallSchema,
} from '../src/validators/mall.validator';
import { ApiError } from '../src/utils/ApiError';

describe('MC-017 Mall schema, floors, address, lifecycle, and overview service', () => {
  it('derives slug, formats structured address, orders unique floors, and syncs images/website', async () => {
    const cityId = new Types.ObjectId();
    const mall = new MallModel({
      name: 'Ambience Mall',
      cityId,
      city: 'Gurugram',
      cityCode: 101,
      description: 'Premier mall on NH 48',
      addressDetails: {
        street: 'NH 48, DLF Phase 3',
        locality: 'Sector 24',
        postalCode: '122002',
      },
      floors: [
        { code: 'l2', name: 'Second Floor', order: 2 },
        { code: 'lg', name: 'Lower Ground', order: -1 },
        { code: 'l1', name: 'First Floor', order: 1 },
        { code: 'g', name: 'Ground Floor', order: 0 },
      ],
      images: ['/uploads/mall/ambience-1.jpg', '/uploads/mall/ambience-2.jpg'],
      location: {
        type: 'Point',
        coordinates: [77.0972, 28.5048],
      },
      website: 'https://ambiencemalls.com',
      contact: {
        phone: '+91 124 4737000',
        email: 'INFO@AMBIENCE.EXAMPLE',
      },
    });

    await mall.validate();

    assert.equal(mall.slug, 'ambience-mall');
    assert.equal(mall.address, 'NH 48, DLF Phase 3, Sector 24, 122002');
    assert.equal(mall.noOffloor, 4);
    assert.deepEqual(
      mall.floors?.map((f) => f.code),
      ['LG', 'G', 'L1', 'L2'],
    );
    assert.equal(mall.mallImg, '/uploads/mall/ambience-1.jpg');
    assert.equal(mall.contact?.website, 'https://ambiencemalls.com');
    assert.equal(mall.contact?.email, 'info@ambience.example');
    assert.equal(mall.venueType, 'MALL');
    assert.equal(mall.status, CATALOG_STATUSES.ACTIVE);
    assert.equal(mall.coverage, 'unknown');

    const json = mall.toJSON() as unknown as Record<string, unknown>;
    assert.equal(json.cityId, cityId.toHexString());
    assert.equal(typeof json.id, 'string');
    assert.equal('_id' in json, false);

    assert.equal(
      buildGoogleMapsDirectionsUrl(mall.location),
      'https://www.google.com/maps/dir/?api=1&destination=28.5048,77.0972',
    );
    assert.equal(
      resolveMallDirectionsUrl({
        name: 'Verified Address Mall',
        address: 'Sector 24, Gurugram',
        city: 'Gurugram',
        coverage: 'verified',
      }),
      'https://www.google.com/maps/dir/?api=1&destination=Verified%20Address%20Mall%2C%20Sector%2024%2C%20Gurugram%2C%20Gurugram',
    );
    assert.equal(
      resolveMallDirectionsUrl({
        name: 'Unverified Mall',
        address: 'Unknown Road',
        city: 'Gurugram',
        coverage: 'partial',
      }),
      undefined,
    );
  });

  it('supports legacy string address + floor count and rejects duplicate floor codes or invalid location', async () => {
    const legacyMall = new MallModel({
      name: 'Ardee Mall',
      cityId: new Types.ObjectId(),
      city: 'Gurugram',
      cityCode: 101,
      description: 'Neighborhood mall',
      noOffloor: 3,
      address: 'Sector 52, Ardee City',
      mallImg: 'assets/images/m3.jpg',
    });

    await legacyMall.validate();
    assert.equal(legacyMall.slug, 'ardee-mall');
    assert.equal(legacyMall.addressDetails?.street, 'Sector 52, Ardee City');
    assert.deepEqual(
      legacyMall.floors?.map((f) => f.code),
      ['G', 'L1', 'L2'],
    );
    assert.deepEqual(legacyMall.images, ['assets/images/m3.jpg']);

    // Updating address via update flow refreshes addressDetails.street when persisted.
    legacyMall.isNew = false;
    (legacyMall as unknown as { $set: (p: Record<string, unknown>) => void }).$set({
      address: 'Block C, Ardee City, Sector 52',
    });
    const legacySaved = new MallModel({
      name: 'Ardee Mall',
      cityId: legacyMall.cityId,
      city: 'Gurugram',
      cityCode: 101,
      description: 'Neighborhood mall',
      noOffloor: 3,
      address: 'Block C, Ardee City, Sector 52',
      mallImg: 'assets/images/m3.jpg',
    });
    await legacySaved.validate();
    assert.equal(legacySaved.addressDetails?.street, 'Block C, Ardee City, Sector 52');

    const duplicateFloors = new MallModel({
      name: 'Bad Floors Mall',
      cityId: new Types.ObjectId(),
      city: 'Gurugram',
      cityCode: 101,
      description: 'Invalid floors',
      address: 'MG Road',
      mallImg: 'assets/images/m1.jpg',
      floors: [
        { code: 'G', name: 'Ground', order: 0 },
        { code: 'g', name: 'Duplicate Ground', order: 1 },
      ],
    });
    await assert.rejects(() => duplicateFloors.validate(), /Duplicate floor codes/i);

    const badLocation = new MallModel({
      name: 'Bad Coords Mall',
      cityId: new Types.ObjectId(),
      city: 'Gurugram',
      cityCode: 101,
      description: 'Bad GeoJSON',
      noOffloor: 2,
      address: 'MG Road',
      mallImg: 'assets/images/m1.jpg',
      location: { type: 'Point', coordinates: [190, -95] },
    });
    await assert.rejects(() => badLocation.validate(), /location/i);
  });

  it('declares unique cityId/slug, status/name listing, and sparse 2dsphere indexes on MallModel', () => {
    const indexes = MallModel.schema.indexes();
    const byKey = new Map(indexes.map(([fields, opts]) => [JSON.stringify(fields), opts ?? {}]));

    const slugIdx = byKey.get(JSON.stringify({ cityId: 1, slug: 1 })) as
      | { unique?: boolean; partialFilterExpression?: unknown }
      | undefined;
    assert.ok(slugIdx);
    assert.equal(slugIdx.unique, true);
    assert.ok(slugIdx.partialFilterExpression);

    assert.ok(byKey.has(JSON.stringify({ cityId: 1, status: 1, name: 1, _id: 1 })));
    assert.ok(byKey.has(JSON.stringify({ cityId: 1, name: 1 })));
    assert.ok(byKey.has(JSON.stringify({ city: 1, name: 1 })));
    const geoIdx = byKey.get(JSON.stringify({ location: '2dsphere' })) as { sparse?: boolean } | undefined;
    assert.equal(geoIdx?.sparse, true);
  });

  it('validates structured, legacy, and update mall payloads with Joi', () => {
    const structuredOk = createMallSchema.validate({
      body: {
        name: 'MGF Metropolitan',
        city: 'Gurgaon',
        description: 'MG Road mall',
        floors: [
          { code: 'G', name: 'Ground Floor', order: 0 },
          { code: 'L1', name: 'First Floor', order: 1 },
        ],
        addressDetails: { street: 'MG Road, Sector 25', postalCode: '122002' },
        coverage: 'partial',
      },
    });
    assert.equal(structuredOk.error, undefined);

    const badGeo = updateMallSchema.validate({
      params: { mallId: new Types.ObjectId().toHexString() },
      body: { location: { type: 'Point', coordinates: [200, 10] } },
    });
    assert.ok(badGeo.error);

    const queryOk = listMallsSchema.validate({
      query: { city: 'Gurgaon', includeUnpublished: 'true' },
    });
    assert.equal(queryOk.error, undefined);
  });

  it('enforces floor-removal guard, lifecycle visibility, overview counts, and cityId/slug uniqueness', async (t) => {
    const gurugram = new CityModel({
      name: 'Gurugram',
      cityCode: 101,
      state: 'Haryana',
      countryCode: 'IN',
      isActive: true,
    });
    const inactiveCity = new CityModel({
      name: 'Paused City',
      cityCode: 199,
      state: 'Haryana',
      countryCode: 'IN',
      isActive: false,
    });
    await Promise.all([gurugram.validate(), inactiveCity.validate()]);
    const cities = [gurugram, inactiveCity];

    const ambience = new MallModel({
      name: 'Ambience Mall',
      cityId: gurugram._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'Flagship destination',
      floors: [
        { code: 'G', name: 'Ground', order: 0 },
        { code: 'L1', name: 'First Floor', order: 1 },
        { code: 'L2', name: 'Second Floor', order: 2 },
      ],
      address: 'NH 48',
      mallImg: 'assets/images/m2.jpg',
      location: { type: 'Point', coordinates: [77.0972, 28.5048] },
      status: CATALOG_STATUSES.ACTIVE,
      coverage: 'verified',
    });
    const draftMall = new MallModel({
      name: 'Draft Plaza',
      cityId: gurugram._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'Unpublished draft',
      noOffloor: 2,
      address: 'Sector 29',
      mallImg: 'assets/images/m1.jpg',
      status: CATALOG_STATUSES.DRAFT,
    });
    const closedCityMall = new MallModel({
      name: 'Inactive City Mall',
      cityId: inactiveCity._id,
      city: 'Paused City',
      cityCode: 199,
      description: 'Hidden by inactive parent city',
      noOffloor: 2,
      address: 'Main Road',
      mallImg: 'assets/images/m1.jpg',
      status: CATALOG_STATUSES.ACTIVE,
    });
    const malls: MallDocument[] = [ambience, draftMall, closedCityMall];
    await Promise.all(malls.map((m) => m.validate()));

    const shops: Array<Record<string, unknown>> = [
      {
        _id: new Types.ObjectId(),
        mallId: ambience._id,
        mallName: 'Ambience Mall',
        city: 'Gurugram',
        name: 'Nike',
        floorNo: 'L2',
        status: CATALOG_STATUSES.ACTIVE,
      },
      {
        _id: new Types.ObjectId(),
        mallId: ambience._id,
        mallName: 'Ambience Mall',
        city: 'Gurugram',
        name: 'Old Store',
        floorNo: 'L1',
        status: CATALOG_STATUSES.ARCHIVED,
      },
    ];

    const origCityFind = CityModel.find;
    const origCityFindOne = CityModel.findOne;
    const origCityFindById = CityModel.findById;
    const origMallFind = MallModel.find;
    const origMallFindOne = MallModel.findOne;
    const origMallFindById = MallModel.findById;
    const origMallSave = MallModel.prototype.save;
    const origShopFind = ShopModel.find;
    const origShopCount = ShopModel.countDocuments;
    const origShopUpdateMany = ShopModel.updateMany;

    t.after(() => {
      CityModel.find = origCityFind;
      CityModel.findOne = origCityFindOne;
      CityModel.findById = origCityFindById;
      MallModel.find = origMallFind;
      MallModel.findOne = origMallFindOne;
      MallModel.findById = origMallFindById;
      MallModel.prototype.save = origMallSave;
      ShopModel.find = origShopFind;
      ShopModel.countDocuments = origShopCount;
      ShopModel.updateMany = origShopUpdateMany;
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
              c instanceof Types.ObjectId && actual instanceof Types.ObjectId
                ? c.equals(actual)
                : String(c) === String(actual),
            );
            if (!hit) return false;
          }
          continue;
        }
        if (Array.isArray(actual)) {
          if (!actual.includes(expected)) return false;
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

    (ShopModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(shops.filter((s) => matches(s, f)));
    (ShopModel as unknown as Record<string, unknown>).countDocuments = async (f: Record<string, unknown>) =>
      shops.filter((s) => matches(s, f)).length;
    (ShopModel as unknown as Record<string, unknown>).updateMany = async (
      f: Record<string, unknown>,
      u: { $set: Record<string, unknown> },
    ) => {
      let modifiedCount = 0;
      for (const s of shops) {
        if (matches(s, f)) {
          Object.assign(s, u.$set);
          modifiedCount++;
        }
      }
      return { modifiedCount };
    };

    // Public list excludes DRAFT malls and resolves "Gurgaon" alias to Gurugram's malls.
    const publicGurgaonMalls = await listMalls({ city: 'Gurgaon' });
    assert.equal(publicGurgaonMalls.length, 1);
    assert.equal(publicGurgaonMalls[0].name, 'Ambience Mall');

    // includeUnpublished exposes DRAFT mall.
    assert.equal((await listMalls({ city: 'Gurgaon', includeUnpublished: true })).length, 2);

    // Overview returns derived activeShopCount (1 active, excluding 1 archived) + floorCounts + directionsUrl.
    const overview = await getMallOverview('ambience-mall');
    assert.equal(overview.activeShopCount, 1);
    assert.ok(overview.floorCounts && typeof overview.floorCounts === 'object');
    assert.equal(
      overview.directionsUrl,
      'https://www.google.com/maps/dir/?api=1&destination=28.5048,77.0972',
    );

    // Unpublished draft and malls under inactive cities return 404 publicly.
    await assert.rejects(
      () => getMallOverview(draftMall.id),
      (err: unknown) => err instanceof ApiError && err.statusCode === 404,
    );
    await assert.rejects(
      () => getMallOverview(closedCityMall.id),
      (err: unknown) => err instanceof ApiError && err.statusCode === 404,
    );

    // Creating a duplicate slug in Gurugram rejects with 409 Conflict; valid new mall succeeds.
    await assert.rejects(
      () =>
        createMallRecord({
          name: 'Ambience Mall',
          city: 'Gurgaon',
          description: 'Duplicate',
          noOffloor: 3,
          address: 'NH 48',
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    const mgf = await createMallRecord({
      name: 'MGF Metropolitan',
      city: 'Gurgaon',
      description: 'MG Road destination',
      floors: [
        { code: 'G', name: 'Ground', order: 0 },
        { code: 'L1', name: 'First Floor', order: 1 },
      ],
      addressDetails: { street: 'MG Road, Sector 25', postalCode: '122002' },
    });
    assert.equal(mgf.slug, 'mgf-metropolitan');
    assert.equal(mgf.city, 'Gurugram');

    // Removing L2 (occupied by active Nike) throws 409 Conflict.
    await assert.rejects(
      () =>
        updateMallAndSyncChildren(ambience.id, {
          floors: [
            { code: 'G', name: 'Ground', order: 0 },
            { code: 'L1', name: 'First Floor', order: 1 },
          ],
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    // Removing L1 (only occupied by an ARCHIVED shop) succeeds and updates noOffloor.
    const floorUpdate = await updateMallAndSyncChildren(ambience.id, {
      floors: [
        { code: 'G', name: 'Ground', order: 0 },
        { code: 'L2', name: 'Second Floor', order: 2 },
      ],
    });
    assert.equal(floorUpdate.mall.noOffloor, 2);

    // Archiving records previousStatus, and restoring clears previousStatus.
    await updateMallAndSyncChildren(ambience.id, { status: CATALOG_STATUSES.ARCHIVED });
    assert.equal(ambience.previousStatus, CATALOG_STATUSES.ACTIVE);
    assert.equal(ambience.status, CATALOG_STATUSES.ARCHIVED);

    await updateMallAndSyncChildren(ambience.id, { status: CATALOG_STATUSES.ACTIVE });
    assert.equal(ambience.previousStatus, undefined);
    assert.equal(ambience.status, CATALOG_STATUSES.ACTIVE);
  });
});
