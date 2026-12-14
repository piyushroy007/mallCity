import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG_STATUSES, USER_ROLES } from '@mallcity/shared';
import { CityModel } from '../src/models/city.model';
import { MallModel } from '../src/models/mall.model';
import { ShopModel } from '../src/models/shop.model';
import {
  getVerificationCoverageReport,
  verifyCatalogEntity,
} from '../src/services/verification.service';
import { updateShopWithDiff } from '../src/services/shop.service';

describe('MC-063 Verification Workflow and Routine Edit Preservation (P25)', () => {
  it('updates verification metadata on explicit verify, keeps verification unchanged on phone edits, and reports due items', async (t) => {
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
      description: 'MG Road mall',
      address: 'MG Road',
      mallImg: 'assets/images/m3.jpg',
      coverage: 'partial',
      status: CATALOG_STATUSES.ACTIVE,
    });
    const shop = new ShopModel({
      name: 'Zara',
      city: 'Gurugram',
      mallId: mall._id,
      mallName: 'MGF Metropolitan',
      floorNo: 'G',
      floorCodes: ['G'],
      shopType: 'Clothing',
      description: 'Apparel store',
      contactNumber: '0124-111222',
      status: CATALOG_STATUSES.ACTIVE,
    });

    const origMallFind = MallModel.find;
    const origMallFindById = MallModel.findById;
    const origMallSave = MallModel.prototype.save;
    const origShopFind = ShopModel.find;
    const origShopFindById = ShopModel.findById;
    const origShopFindOne = ShopModel.findOne;
    const origShopSave = ShopModel.prototype.save;
    const origShopValidate = ShopModel.prototype.validate;

    t.after(() => {
      MallModel.find = origMallFind;
      MallModel.findById = origMallFindById;
      MallModel.prototype.save = origMallSave;
      ShopModel.find = origShopFind;
      ShopModel.findById = origShopFindById;
      ShopModel.findOne = origShopFindOne;
      ShopModel.prototype.save = origShopSave;
      ShopModel.prototype.validate = origShopValidate;
    });

    const wrapList = <T>(docs: T[]) => ({
      select: () => wrapList(docs),
      lean: async () => docs,
    });
    const wrapOne = <T>(doc: T | null) => ({
      select: () => wrapOne(doc),
      lean: async () => doc,
      then: (res: (v: T | null) => unknown, rej?: (e: unknown) => unknown) =>
        Promise.resolve(doc).then(res, rej),
    });

    (MallModel as unknown as Record<string, unknown>).find = () => wrapList([mall]);
    (MallModel as unknown as Record<string, unknown>).findById = () => wrapOne(mall);
    MallModel.prototype.save = async function () {
      return this;
    };

    (ShopModel as unknown as Record<string, unknown>).find = () => wrapList([shop]);
    (ShopModel as unknown as Record<string, unknown>).findById = () => wrapOne(shop);
    (ShopModel as unknown as Record<string, unknown>).findOne = () => wrapOne(null);
    ShopModel.prototype.validate = async function () {
      return undefined as never;
    };
    ShopModel.prototype.save = async function () {
      return this;
    };

    const beforeReport = await getVerificationCoverageReport({ city: 'Gurugram' });
    assert.equal(beforeReport.mallsDueReview, 1);
    assert.equal(beforeReport.shopsDueReview, 1);

    // Explicitly verify Mall & Outlet
    await verifyCatalogEntity({
      entityType: 'Mall',
      entityId: String(mall._id),
      source: 'On-site audit',
      actor: { userId: 'a1', email: 'qa@mallcity.com', role: USER_ROLES.ADMIN },
    });
    assert.equal(mall.coverage, 'verified');
    assert.equal(mall.verification?.verifiedBy, 'qa@mallcity.com');

    const shopVerified = await verifyCatalogEntity({
      entityType: 'Shop',
      entityId: String(shop._id),
      source: 'Store desk phone check',
      actor: { userId: 'a1', email: 'qa@mallcity.com', role: USER_ROLES.ADMIN },
    });
    const verifiedDate = shopVerified.verification.lastVerifiedAt;
    assert.ok(verifiedDate);

    // Routine phone update must NOT overwrite verification date or source
    await updateShopWithDiff(String(shop._id), {
      contactNumber: '0124-9998888',
      contact: { phone: '0124-9998888' },
    });
    assert.equal(
      shop.verification?.lastVerifiedAt
        ? new Date(shop.verification.lastVerifiedAt).toISOString()
        : undefined,
      verifiedDate,
    );
    assert.equal(shop.verification?.source, 'Store desk phone check');

    const afterReport = await getVerificationCoverageReport({ city: 'Gurugram' });
    assert.equal(afterReport.mallsVerified, 1);
    assert.equal(afterReport.mallsDueReview, 0);
    assert.equal(afterReport.shopsVerified, 1);
    assert.equal(afterReport.shopsDueReview, 0);
  });
});
