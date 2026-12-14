import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { Request, Response } from 'express';
import { CATALOG_STATUSES } from '@mallcity/shared';
import { validate } from '../src/middlewares/validate.middleware';
import { CityModel } from '../src/models/city.model';
import { MallModel } from '../src/models/mall.model';
import { ShopModel } from '../src/models/shop.model';
import { archiveMallRecord, listMalls, restoreMallRecord } from '../src/services/mall.service';
import { listShops } from '../src/services/shop.service';
import { updateMallSchema } from '../src/validators/mall.validator';

describe('MC-025 Mall archive/restore visibility & multipart FormData JSON parsing', () => {
  it('E2E-A09: archiving a mall hides child shops publicly and restoring preserves separately archived child status', async (t) => {
    const gurgaon = new CityModel({ name: 'Gurugram', cityCode: 101, state: 'Haryana', isActive: true });
    await gurgaon.validate();

    const mall = new MallModel({
      name: 'Ambience Mall',
      cityId: gurgaon._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'NH 48 destination',
      noOffloor: 3,
      address: 'NH 48',
      mallImg: 'assets/images/m2.jpg',
      status: CATALOG_STATUSES.ACTIVE,
    });
    const activeShop = new ShopModel({
      name: 'Nike',
      mallId: mall._id,
      mallName: 'Ambience Mall',
      city: 'Gurugram',
      floorNo: 'L1',
      floorCodes: ['L1'],
      shopType: 'Shoes',
      description: 'Active outlet',
      shopImg: 'assets/images/m1.jpg',
      status: CATALOG_STATUSES.ACTIVE,
    });
    const separatelyArchivedShop = new ShopModel({
      name: 'Closed Old Store',
      mallId: mall._id,
      mallName: 'Ambience Mall',
      city: 'Gurugram',
      floorNo: 'G',
      floorCodes: ['G'],
      shopType: 'Gifts',
      description: 'Previously archived',
      shopImg: 'assets/images/m1.jpg',
      status: CATALOG_STATUSES.ARCHIVED,
      previousStatus: CATALOG_STATUSES.ACTIVE,
    });
    await Promise.all([mall.validate(), activeShop.validate(), separatelyArchivedShop.validate()]);

    const cities = [gurgaon];
    const malls = [mall];
    const shops = [activeShop, separatelyArchivedShop];

    const origCityFind = CityModel.find;
    const origCityFindById = CityModel.findById;
    const origMallFind = MallModel.find;
    const origMallFindById = MallModel.findById;
    const origMallSave = MallModel.prototype.save;
    const origShopFind = ShopModel.find;

    t.after(() => {
      CityModel.find = origCityFind;
      CityModel.findById = origCityFindById;
      MallModel.find = origMallFind;
      MallModel.findById = origMallFindById;
      MallModel.prototype.save = origMallSave;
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
            if (!ops.$in.some((c) => String(c) === String(actual))) return false;
          }
          continue;
        }
        if (expected instanceof Types.ObjectId) {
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
      then: (resolve: (v: T[]) => void, reject?: (e: unknown) => void) => Promise.resolve(rows).then(resolve, reject),
    });
    const wrapOne = <T>(row: T | null) => ({
      select: () => wrapOne(row),
      lean: async () => row,
      then: (resolve: (v: T | null) => void, reject?: (e: unknown) => void) => Promise.resolve(row).then(resolve, reject),
    });

    (CityModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(cities.filter((c) => matches(c as unknown as Record<string, unknown>, f)));
    (CityModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(cities.find((c) => String(c._id) === String(id)) ?? null);
    (MallModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(malls.filter((m) => matches(m as unknown as Record<string, unknown>, f)));
    (MallModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(malls.find((m) => String(m._id) === String(id)) ?? null);
    MallModel.prototype.save = async function () {
      return this;
    };
    (ShopModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(shops.filter((s) => matches(s as unknown as Record<string, unknown>, f)));

    // Initial public state shows mall and activeShop only
    assert.deepEqual((await listMalls()).map((m) => m.name), ['Ambience Mall']);
    assert.deepEqual((await listShops({ mallId: mall.id })).map((s) => s.name), ['Nike']);

    // Archive mall -> hides mall and active child outlet from public searches
    await archiveMallRecord(mall.id);
    assert.equal(mall.status, CATALOG_STATUSES.ARCHIVED);
    assert.deepEqual(await listMalls(), []);
    assert.deepEqual(await listShops({}), []);

    // Restore mall -> Nike returns, separately archived outlet remains archived
    await restoreMallRecord(mall.id);
    assert.equal(mall.status, CATALOG_STATUSES.ACTIVE);
    assert.equal(separatelyArchivedShop.status, CATALOG_STATUSES.ARCHIVED);
    assert.deepEqual((await listMalls()).map((m) => m.name), ['Ambience Mall']);
    assert.deepEqual((await listShops({ mallId: mall.id })).map((s) => s.name), ['Nike']);
  });

  it('parses multipart JSON structured fields and permits image-only mall updates', async () => {
    const mw = validate(updateMallSchema);
    const jsonReq = {
      headers: { 'content-type': 'multipart/form-data; boundary=---123' },
      params: { mallId: '65f111111111111111111111' },
      query: {},
      body: {
        addressDetails: JSON.stringify({ street: 'NH 48', locality: 'Sector 24', postalCode: '122002' }),
        contact: JSON.stringify({ phone: '0124-4737000', website: 'https://ambiencemalls.com' }),
      },
    } as unknown as Request;

    let err1: unknown;
    await mw(jsonReq, {} as Response, (e?: unknown) => {
      err1 = e;
    });
    assert.equal(err1, undefined);
    assert.equal((jsonReq.body.addressDetails as { locality: string }).locality, 'Sector 24');

    const fileOnlyReq = {
      headers: { 'content-type': 'multipart/form-data; boundary=---123' },
      params: { mallId: '65f111111111111111111111' },
      query: {},
      body: {},
      file: { path: '/tmp/fake.jpg' } as Express.Multer.File,
    } as unknown as Request;

    let err2: unknown;
    await mw(fileOnlyReq, {} as Response, (e?: unknown) => {
      err2 = e;
    });
    assert.equal(err2, undefined);
  });
});
