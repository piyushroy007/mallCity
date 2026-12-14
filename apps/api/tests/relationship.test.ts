import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { CityModel } from '../src/models/city.model';
import { MallDocument, MallModel } from '../src/models/mall.model';
import { ShopModel } from '../src/models/shop.model';
import {
  buildMallFilter,
  buildShopFilter,
  resolveCityReference,
  resolveMallReference,
  updateCityAndSyncChildren,
  updateMallAndSyncChildren,
} from '../src/services/catalog-relationship.service';
import {
  applyRelationshipMigration,
  CollectionCounts,
  deserializeManifest,
  MigrationOperation,
  planRelationshipMigration,
  RawCityRecord,
  RawMallRecord,
  RawShopRecord,
  RelationshipSnapshot,
  RelationshipStoreAdapter,
  rollbackRelationshipMigration,
  RollbackEntry,
  serializeManifest,
} from '../src/services/relationship-migration.service';
import { ApiError } from '../src/utils/ApiError';

class InMemoryRelationshipStore implements RelationshipStoreAdapter {
  cities: Array<Record<string, unknown>>;
  malls: Array<Record<string, unknown>>;
  shops: Array<Record<string, unknown>>;

  constructor(snapshot: RelationshipSnapshot) {
    this.cities = snapshot.cities.map((c) => ({ ...c }));
    this.malls = snapshot.malls.map((m) => ({ ...m }));
    this.shops = snapshot.shops.map((s) => ({ ...s }));
  }

  async readSnapshot(): Promise<RelationshipSnapshot> {
    return {
      cities: this.cities.map((c) => ({ ...c })) as unknown as RawCityRecord[],
      malls: this.malls.map((m) => ({ ...m })) as unknown as RawMallRecord[],
      shops: this.shops.map((s) => ({ ...s })) as unknown as RawShopRecord[],
    };
  }

  async readCounts(): Promise<CollectionCounts> {
    return {
      cities: this.cities.length,
      malls: this.malls.length,
      shops: this.shops.length,
    };
  }

  async applyOperations(operations: MigrationOperation[]): Promise<void> {
    for (const op of operations) {
      const targetList = op.collection === 'malls' ? this.malls : this.shops;
      const doc = targetList.find((item) => String(item._id) === String(op.filterId));
      assert.ok(doc, `Expected ${op.collection} record ${op.id}`);
      Object.assign(doc, op.set);
    }
  }

  async applyRollback(entries: RollbackEntry[]): Promise<void> {
    for (const entry of entries) {
      const targetList = entry.collection === 'malls' ? this.malls : this.shops;
      const doc = targetList.find((item) => String(item._id) === String(entry.filterId));
      assert.ok(doc, `Expected ${entry.collection} record ${entry.id} for rollback`);
      Object.assign(doc, entry.set);
      for (const key of entry.unset) {
        delete doc[key];
      }
    }
  }
}

function matchesCondition(doc: Record<string, unknown>, cond: Record<string, unknown>): boolean {
  for (const [key, expected] of Object.entries(cond)) {
    if (key === '$or' && Array.isArray(expected)) {
      if (!expected.some((branch) => matchesCondition(doc, branch as Record<string, unknown>))) {
        return false;
      }
      continue;
    }
    if (key === '$and' && Array.isArray(expected)) {
      if (!expected.every((branch) => matchesCondition(doc, branch as Record<string, unknown>))) {
        return false;
      }
      continue;
    }

    const actual = doc[key];
    if (expected && typeof expected === 'object' && !(expected instanceof RegExp) && !(expected instanceof Types.ObjectId)) {
      const ops = expected as Record<string, unknown>;
      if ('$exists' in ops) {
        const exists = actual !== undefined;
        if (exists !== Boolean(ops.$exists)) return false;
      }
      if ('$ne' in ops) {
        if (String(actual) === String(ops.$ne)) return false;
      }
      if ('$in' in ops && Array.isArray(ops.$in)) {
        const matched = ops.$in.some((candidate) => {
          if (candidate instanceof Types.ObjectId && actual instanceof Types.ObjectId) {
            return candidate.equals(actual);
          }
          return candidate === actual;
        });
        if (!matched) return false;
      }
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
}

function makeQueryResult<T>(rows: T[]) {
  return {
    select: () => makeQueryResult(rows),
    lean: async () => rows,
    then: (resolve: (value: T[]) => void, reject?: (err: unknown) => void) =>
      Promise.resolve(rows).then(resolve, reject),
  };
}

function createFixtureSnapshot() {
  const gurgaonId = new Types.ObjectId();
  const bengaluruId = new Types.ObjectId();
  const aurangabadMhId = new Types.ObjectId();
  const aurangabadBrId = new Types.ObjectId();

  const ambienceId = new Types.ObjectId();
  const gurgaonCentralId = new Types.ObjectId();
  const bengaluruCentralId = new Types.ObjectId();
  const conflictMallId = new Types.ObjectId();
  const ambiguousMallId = new Types.ObjectId();
  const orphanMallId = new Types.ObjectId();

  const nikeId = new Types.ObjectId();
  const zaraId = new Types.ObjectId();
  const adidasId = new Types.ObjectId();
  const pumaId = new Types.ObjectId();
  const ghostShopId = new Types.ObjectId();

  const snapshot: RelationshipSnapshot = {
    cities: [
      { _id: gurgaonId, name: 'Gurgaon', cityCode: 101, state: 'Haryana' },
      { _id: bengaluruId, name: 'Bengaluru', cityCode: 102, state: 'Karnataka' },
      { _id: aurangabadMhId, name: 'Aurangabad', cityCode: 201, state: 'Maharashtra' },
      { _id: aurangabadBrId, name: 'Aurangabad', cityCode: 202, state: 'Bihar' },
    ],
    malls: [
      { _id: ambienceId, name: 'Ambience Mall', city: 'gurgaon', cityCode: 101 },
      {
        _id: gurgaonCentralId,
        name: 'Central Mall',
        cityId: gurgaonId.toHexString(),
        city: 'Old Gurgaon',
        cityCode: 101,
      },
      {
        _id: bengaluruCentralId,
        name: 'Central Mall',
        cityId: bengaluruId,
        city: 'Bengaluru',
        cityCode: 102,
      },
      { _id: conflictMallId, name: 'Conflict Mall', city: 'Gurgaon', cityCode: 102 },
      { _id: ambiguousMallId, name: 'Ambiguous City Mall', city: 'Aurangabad', cityCode: 0 },
      { _id: orphanMallId, name: 'Orphan Mall', city: 'Atlantis', cityCode: 999 },
    ],
    shops: [
      { _id: nikeId, name: 'Nike', mallName: 'ambience mall', city: 'Gurgaon' },
      {
        _id: zaraId,
        name: 'Zara',
        mallId: gurgaonCentralId.toHexString(),
        mallName: 'Central Mall',
        city: 'Old Gurgaon',
      },
      {
        _id: adidasId,
        name: 'Adidas',
        mallId: bengaluruCentralId,
        mallName: 'Central Mall',
        city: 'Bengaluru',
      },
      { _id: pumaId, name: 'Puma', mallName: 'Central Mall', city: '' },
      { _id: ghostShopId, name: 'Ghost Shop', mallName: 'Missing Mall', city: 'Gurgaon' },
    ],
  };

  return {
    ids: {
      gurgaonId,
      bengaluruId,
      ambienceId,
      gurgaonCentralId,
      bengaluruCentralId,
      conflictMallId,
      ambiguousMallId,
      orphanMallId,
      nikeId,
      zaraId,
      adidasId,
      pumaId,
      ghostShopId,
    },
    snapshot,
  };
}

describe('MC-015 & MC-006 schema, relationships, and migration rehearsal', () => {
  it('defines canonical ObjectId refs, DTO string serialization, and baseline indexes', () => {
    const mallCityIdPath = MallModel.schema.path('cityId') as { instance?: string; options?: { ref?: string } };
    assert.equal(mallCityIdPath.instance, 'ObjectId');
    assert.equal(mallCityIdPath.options?.ref, 'City');

    const shopMallIdPath = ShopModel.schema.path('mallId') as { instance?: string; options?: { ref?: string } };
    assert.equal(shopMallIdPath.instance, 'ObjectId');
    assert.equal(shopMallIdPath.options?.ref, 'Mall');

    const cityId = new Types.ObjectId();
    const mallDoc = new MallModel({
      name: 'Ambience Mall',
      cityId,
      city: 'Gurgaon',
      cityCode: 101,
      description: 'Flagship mall',
      noOffloor: 4,
      address: 'NH 48',
      mallImg: 'assets/images/m1.jpg',
    });
    const mallJson = mallDoc.toJSON() as unknown as Record<string, unknown>;
    assert.equal(typeof mallJson.id, 'string');
    assert.equal(mallJson.cityId, cityId.toHexString());
    assert.equal('_id' in mallJson, false);

    const shopDoc = new ShopModel({
      name: 'Nike',
      city: 'Gurgaon',
      mallName: 'Ambience Mall',
      mallId: mallDoc._id,
      description: 'Sports store',
      shopType: 'Shoes',
      floorNo: 'L1',
      shopImg: 'assets/images/m1.jpg',
    });
    const shopJson = shopDoc.toJSON() as unknown as Record<string, unknown>;
    assert.equal(typeof shopJson.id, 'string');
    assert.equal(shopJson.mallId, mallDoc._id.toHexString());
    assert.equal('_id' in shopJson, false);

    const cityIndexes = CityModel.schema.indexes().map(([fields]) => JSON.stringify(fields));
    assert.ok(cityIndexes.includes(JSON.stringify({ name: 1, state: 1 })));

    const mallIndexes = MallModel.schema.indexes().map(([fields]) => JSON.stringify(fields));
    assert.ok(mallIndexes.includes(JSON.stringify({ cityId: 1, name: 1 })));
    assert.ok(mallIndexes.includes(JSON.stringify({ city: 1, name: 1 })));

    const shopIndexes = ShopModel.schema.indexes().map(([fields]) => JSON.stringify(fields));
    assert.ok(shopIndexes.includes(JSON.stringify({ mallId: 1, name: 1 })));
    assert.ok(shopIndexes.includes(JSON.stringify({ mallId: 1, floorNo: 1, name: 1 })));
    assert.ok(shopIndexes.includes(JSON.stringify({ mallId: 1, shopType: 1, name: 1 })));
    assert.ok(shopIndexes.includes(JSON.stringify({ city: 1, name: 1 })));
  });

  it('dry-runs, detects ambiguous/unresolved links, applies idempotently, and rolls back cleanly', async () => {
    const { ids, snapshot } = createFixtureSnapshot();
    const store = new InMemoryRelationshipStore(snapshot);

    // 1. Dry-run makes zero mutations and flags expected ambiguous/unresolved records.
    const dryPlan = planRelationshipMigration(await store.readSnapshot());
    assert.deepEqual(dryPlan.counts, { cities: 4, malls: 6, shops: 5 });
    assert.deepEqual(dryPlan.mallSummary, {
      alreadyValid: 1,
      toBackfill: 1,
      toNormalizeIdType: 1,
      toSyncDisplay: 0,
      ambiguous: 2,
      unresolved: 1,
    });
    assert.deepEqual(dryPlan.shopSummary, {
      alreadyValid: 1,
      toBackfill: 1,
      toNormalizeIdType: 1,
      toSyncDisplay: 0,
      ambiguous: 1,
      unresolved: 1,
    });
    assert.equal(dryPlan.ambiguousRecords.length, 3);
    assert.equal(dryPlan.unresolvedRecords.length, 2);
    assert.deepEqual(await store.readSnapshot(), snapshot);

    // 2. Apply preserves counts, normalizes IDs/display fields, leaves ambiguous/unresolved intact, and is idempotent.
    const applyResult = await applyRelationshipMigration(store);
    assert.equal(applyResult.countsPreserved, true);
    assert.equal(applyResult.idempotentAfterApply, true);
    assert.deepEqual(applyResult.countsAfter, { cities: 4, malls: 6, shops: 5 });

    const migrated = await store.readSnapshot();
    const ambienceAfter = migrated.malls.find((m) => String(m._id) === ids.ambienceId.toHexString())!;
    assert.ok(ambienceAfter.cityId instanceof Types.ObjectId);
    assert.equal(ambienceAfter.cityId.toHexString(), ids.gurgaonId.toHexString());
    assert.equal(ambienceAfter.city, 'Gurgaon');

    const gurgaonCentralAfter = migrated.malls.find(
      (m) => String(m._id) === ids.gurgaonCentralId.toHexString(),
    )!;
    assert.ok(gurgaonCentralAfter.cityId instanceof Types.ObjectId);
    assert.equal(gurgaonCentralAfter.city, 'Gurgaon');

    const nikeAfter = migrated.shops.find((s) => String(s._id) === ids.nikeId.toHexString())!;
    assert.ok(nikeAfter.mallId instanceof Types.ObjectId);
    assert.equal(nikeAfter.mallId.toHexString(), ids.ambienceId.toHexString());
    assert.equal(nikeAfter.mallName, 'Ambience Mall');
    assert.equal(nikeAfter.city, 'Gurgaon');

    const zaraAfter = migrated.shops.find((s) => String(s._id) === ids.zaraId.toHexString())!;
    assert.ok(zaraAfter.mallId instanceof Types.ObjectId);
    assert.equal(zaraAfter.city, 'Gurgaon');

    const conflictMallAfter = migrated.malls.find(
      (m) => String(m._id) === ids.conflictMallId.toHexString(),
    )!;
    assert.equal(conflictMallAfter.cityId, undefined);

    const pumaAfter = migrated.shops.find((s) => String(s._id) === ids.pumaId.toHexString())!;
    assert.equal(pumaAfter.mallId, undefined);

    // 3. Serialize & deserialize rollback manifest (verifying ObjectId preservation) and roll back.
    const restoredManifest = deserializeManifest(serializeManifest(applyResult.manifest));
    const rollbackResult = await rollbackRelationshipMigration(store, restoredManifest);
    assert.equal(rollbackResult.countsPreserved, true);
    assert.equal(rollbackResult.restoredCount, 4);

    const rolledBack = await store.readSnapshot();
    const ambienceRolled = rolledBack.malls.find((m) => String(m._id) === ids.ambienceId.toHexString())!;
    assert.equal('cityId' in ambienceRolled, false);
    assert.equal(ambienceRolled.city, 'gurgaon');

    const zaraRolled = rolledBack.shops.find((s) => String(s._id) === ids.zaraId.toHexString())!;
    assert.equal(typeof zaraRolled.mallId, 'string');
    assert.equal(zaraRolled.city, 'Old Gurgaon');
  });

  it('preserves parent-child links and syncs display fields when renaming a city or mall', async (t) => {
    const gurgaonId = new Types.ObjectId();
    const bengaluruId = new Types.ObjectId();
    const mallId = new Types.ObjectId();
    const shopId = new Types.ObjectId();

    const gurgaonDoc = new CityModel({
      _id: gurgaonId,
      name: 'Gurgaon',
      cityCode: 101,
      state: 'Haryana',
    });
    const bengaluruDoc = new CityModel({
      _id: bengaluruId,
      name: 'Bengaluru',
      cityCode: 102,
      state: 'Karnataka',
    });
    const cities = [gurgaonDoc, bengaluruDoc];
    gurgaonDoc.save = async () => gurgaonDoc;
    bengaluruDoc.save = async () => bengaluruDoc;
    const ambienceMallDoc = new MallModel({
      _id: mallId,
      cityId: gurgaonId,
      name: 'Ambience Mall',
      city: 'Gurgaon',
      cityCode: 101,
      description: 'Flagship mall',
      noOffloor: 4,
      address: 'NH 48',
      mallImg: 'assets/images/m1.jpg',
    });
    ambienceMallDoc.save = async () => ambienceMallDoc;
    const malls: MallDocument[] = [ambienceMallDoc];
    const shops: Array<Record<string, unknown>> = [
      {
        _id: shopId,
        id: shopId.toHexString(),
        mallId,
        mallName: 'Ambience Mall',
        city: 'Gurgaon',
        name: 'Nike',
      },
    ];

    const origCityFindById = CityModel.findById;
    const origCityFindOne = CityModel.findOne;
    const origCityFind = CityModel.find;
    const origCityFindByIdAndUpdate = CityModel.findByIdAndUpdate;
    const origMallFind = MallModel.find;
    const origMallFindOne = MallModel.findOne;
    const origMallFindById = MallModel.findById;
    const origMallFindByIdAndUpdate = MallModel.findByIdAndUpdate;
    const origMallUpdateMany = MallModel.updateMany;
    const origShopFind = ShopModel.find;
    const origShopUpdateMany = ShopModel.updateMany;

    t.after(() => {
      CityModel.findById = origCityFindById;
      CityModel.findOne = origCityFindOne;
      CityModel.find = origCityFind;
      CityModel.findByIdAndUpdate = origCityFindByIdAndUpdate;
      MallModel.find = origMallFind;
      MallModel.findOne = origMallFindOne;
      MallModel.findById = origMallFindById;
      MallModel.findByIdAndUpdate = origMallFindByIdAndUpdate;
      MallModel.updateMany = origMallUpdateMany;
      ShopModel.find = origShopFind;
      ShopModel.updateMany = origShopUpdateMany;
    });

    (CityModel as unknown as Record<string, unknown>).findById = async (id: unknown) =>
      cities.find((c) => String(c._id) === String(id)) ?? null;
    (CityModel as unknown as Record<string, unknown>).findOne = async (query: Record<string, unknown>) =>
      cities.find((c) => matchesCondition(c as unknown as Record<string, unknown>, query)) ?? null;
    (CityModel as unknown as Record<string, unknown>).find = (query: Record<string, unknown>) =>
      makeQueryResult(
        cities.filter((c) => matchesCondition(c as unknown as Record<string, unknown>, query)),
      );
    (CityModel as unknown as Record<string, unknown>).findByIdAndUpdate = async (
      id: unknown,
      patch: Record<string, unknown>,
    ) => {
      const target = cities.find((c) => String(c._id) === String(id));
      if (!target) return null;
      Object.assign(target, patch);
      return target;
    };

    (MallModel as unknown as Record<string, unknown>).find = (query: Record<string, unknown>) =>
      makeQueryResult(
        malls.filter((m) => matchesCondition(m as unknown as Record<string, unknown>, query)),
      );
    (MallModel as unknown as Record<string, unknown>).findOne = async (query: Record<string, unknown>) =>
      malls.find((m) => matchesCondition(m as unknown as Record<string, unknown>, query)) ?? null;
    (MallModel as unknown as Record<string, unknown>).findById = async (id: unknown) =>
      malls.find((m) => String(m._id) === String(id)) ?? null;
    (MallModel as unknown as Record<string, unknown>).findByIdAndUpdate = async (
      id: unknown,
      patch: Record<string, unknown>,
    ) => {
      const target = malls.find((m) => String(m._id) === String(id));
      if (!target) return null;
      Object.assign(target, patch);
      return target;
    };
    (MallModel as unknown as Record<string, unknown>).updateMany = async (
      query: Record<string, unknown>,
      update: { $set: Record<string, unknown> },
    ) => {
      let modifiedCount = 0;
      for (const mall of malls) {
        if (matchesCondition(mall as unknown as Record<string, unknown>, query)) {
          Object.assign(mall, update.$set);
          modifiedCount++;
        }
      }
      return { modifiedCount };
    };

    (ShopModel as unknown as Record<string, unknown>).updateMany = async (
      query: Record<string, unknown>,
      update: { $set: Record<string, unknown> },
    ) => {
      let modifiedCount = 0;
      for (const shop of shops) {
        if (matchesCondition(shop, query)) {
          Object.assign(shop, update.$set);
          modifiedCount++;
        }
      }
      return { modifiedCount };
    };

    // Rename City Gurgaon -> Gurugram and update cityCode 101 -> 109.
    const cityResult = await updateCityAndSyncChildren(gurgaonId.toHexString(), {
      name: 'Gurugram',
      cityCode: 109,
    });
    assert.equal(cityResult.syncedMallsCount, 1);
    assert.equal(cityResult.syncedShopsCount, 1);
    assert.equal(malls[0].city, 'Gurugram');
    assert.equal(malls[0].cityCode, 109);
    assert.equal(shops[0].city, 'Gurugram');

    // Rename Mall Ambience Mall -> Ambience Mall Gurugram.
    const mallResult = await updateMallAndSyncChildren(mallId.toHexString(), {
      name: 'Ambience Mall Gurugram',
    });
    assert.equal(mallResult.syncedShopsCount, 1);
    assert.equal(shops[0].mallName, 'Ambience Mall Gurugram');

    // Canonical filter helpers still locate children under renamed city/mall.
    const mallFilter = await buildMallFilter({ city: 'Gurugram' });
    assert.equal(
      malls.filter((m) => matchesCondition(m as unknown as Record<string, unknown>, mallFilter))
        .length,
      1,
    );

    const shopFilter = await buildShopFilter({ city: 'Gurugram' });
    assert.equal(shops.filter((s) => matchesCondition(s, shopFilter)).length, 1);

    // Reference resolvers reject mismatched cityId vs cityCode and resolve renamed parents cleanly.
    const resolvedCity = await resolveCityReference({ city: 'Gurugram' });
    assert.equal(String(resolvedCity._id), gurgaonId.toHexString());

    await assert.rejects(
      () => resolveCityReference({ cityId: gurgaonId.toHexString(), cityCode: 102 }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    const resolvedMall = await resolveMallReference({ mallId: mallId.toHexString() });
    assert.equal(resolvedMall.cityName, 'Gurugram');
    assert.equal(resolvedMall.mall.name, 'Ambience Mall Gurugram');

    // Ambiguous mallName across two cities rejects without city qualifier, succeeds with city qualifier.
    const centralBengaluru = new MallModel({
      _id: new Types.ObjectId(),
      cityId: bengaluruId,
      name: 'Central Mall',
      city: 'Bengaluru',
      cityCode: 102,
      description: 'Bengaluru mall',
      noOffloor: 3,
      address: 'MG Road',
      mallImg: 'assets/images/m1.jpg',
    });
    malls.push(centralBengaluru);
    const gurgaonCentral = new MallModel({
      _id: new Types.ObjectId(),
      cityId: gurgaonId,
      name: 'Central Mall',
      city: 'Gurugram',
      cityCode: 109,
      description: 'Gurugram mall',
      noOffloor: 3,
      address: 'Sector 25',
      mallImg: 'assets/images/m1.jpg',
    });
    malls.push(gurgaonCentral);

    await assert.rejects(
      () => resolveMallReference({ mallName: 'Central Mall' }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    const disambiguatedMall = await resolveMallReference({
      mallName: 'Central Mall',
      city: 'Gurugram',
    });
    assert.equal(String(disambiguatedMall.mall._id), String(gurgaonCentral._id));
    assert.equal(disambiguatedMall.cityName, 'Gurugram');

    // Duplicate cityCode conflict on updateCityAndSyncChildren is rejected cleanly.
    await assert.rejects(
      () => updateCityAndSyncChildren(gurgaonId.toHexString(), { cityCode: 102 }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );
  });
});
