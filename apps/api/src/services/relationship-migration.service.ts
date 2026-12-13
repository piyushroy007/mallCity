import { AnyBulkWriteOperation } from 'mongodb';
import { Types } from 'mongoose';
import { CityModel } from '../models/city.model';
import { MallModel } from '../models/mall.model';
import { ShopModel } from '../models/shop.model';
import { toObjectId } from './catalog-relationship.service';

export interface RawCityRecord {
  _id: Types.ObjectId | string;
  name: string;
  cityCode: number;
  state?: string;
}

export interface RawMallRecord {
  _id: Types.ObjectId | string;
  name: string;
  cityId?: Types.ObjectId | string;
  city?: string;
  cityCode?: number;
}

export interface RawShopRecord {
  _id: Types.ObjectId | string;
  name: string;
  mallId?: Types.ObjectId | string;
  mallName?: string;
  city?: string;
}

export interface RelationshipSnapshot {
  cities: RawCityRecord[];
  malls: RawMallRecord[];
  shops: RawShopRecord[];
}

export interface CollectionCounts {
  cities: number;
  malls: number;
  shops: number;
}

export interface RelationshipIssue {
  collection: 'malls' | 'shops';
  id: string;
  name: string;
  reason: string;
  candidateIds?: string[];
}

export type OperationKind = 'backfill' | 'normalize_id' | 'sync_display';

export interface MigrationOperation {
  collection: 'malls' | 'shops';
  id: string;
  filterId: Types.ObjectId | string;
  kind: OperationKind;
  set: Record<string, unknown>;
  before: {
    set: Record<string, unknown>;
    unset: string[];
  };
}

export interface MigrationPlan {
  counts: CollectionCounts;
  mallSummary: {
    alreadyValid: number;
    toBackfill: number;
    toNormalizeIdType: number;
    toSyncDisplay: number;
    ambiguous: number;
    unresolved: number;
  };
  shopSummary: {
    alreadyValid: number;
    toBackfill: number;
    toNormalizeIdType: number;
    toSyncDisplay: number;
    ambiguous: number;
    unresolved: number;
  };
  ambiguousRecords: RelationshipIssue[];
  unresolvedRecords: RelationshipIssue[];
  operations: MigrationOperation[];
}

export interface RollbackEntry {
  collection: 'malls' | 'shops';
  id: string;
  filterId: Types.ObjectId | string;
  set: Record<string, unknown>;
  unset: string[];
}

export interface RollbackManifest {
  createdAt: string;
  countsBefore: CollectionCounts;
  operations: RollbackEntry[];
}

export interface RelationshipStoreAdapter {
  readSnapshot(): Promise<RelationshipSnapshot>;
  readCounts(): Promise<CollectionCounts>;
  applyOperations(operations: MigrationOperation[]): Promise<void>;
  applyRollback(entries: RollbackEntry[]): Promise<void>;
}

function normalizeLabel(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function toIdString(value: unknown): string {
  if (value instanceof Types.ObjectId) {
    return value.toHexString();
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^[0-9a-fA-F]{24}$/.test(trimmed)) {
      return trimmed.toLowerCase();
    }
    return trimmed;
  }
  return '';
}

function toCanonicalObjectIdOrValue(id: string): Types.ObjectId | string {
  return toObjectId(id) ?? id;
}

function buildBeforeSnapshot(
  doc: object,
  setFields: Record<string, unknown>,
): { set: Record<string, unknown>; unset: string[] } {
  const record = doc as Record<string, unknown>;
  const set: Record<string, unknown> = {};
  const unset: string[] = [];

  for (const key of Object.keys(setFields)) {
    if (Object.prototype.hasOwnProperty.call(record, key) && record[key] !== undefined) {
      set[key] = record[key];
    } else {
      unset.push(key);
    }
  }

  return { set, unset };
}

function hasValueChanged(current: unknown, next: unknown): boolean {
  if (next instanceof Types.ObjectId) {
    return !(current instanceof Types.ObjectId) || current.toHexString() !== next.toHexString();
  }
  return current !== next;
}

/**
 * Inspect a snapshot of cities, malls, and shops and produce a deterministic,
 * idempotent migration plan without mutating any records.
 */
export function planRelationshipMigration(snapshot: RelationshipSnapshot): MigrationPlan {
  const counts: CollectionCounts = {
    cities: snapshot.cities.length,
    malls: snapshot.malls.length,
    shops: snapshot.shops.length,
  };

  const cityById = new Map<string, RawCityRecord>();
  const cityByCode = new Map<number, RawCityRecord[]>();
  const cityByName = new Map<string, RawCityRecord[]>();

  for (const city of snapshot.cities) {
    const idStr = toIdString(city._id);
    if (idStr) {
      cityById.set(idStr, city);
    }
    if (typeof city.cityCode === 'number' && Number.isFinite(city.cityCode)) {
      const list = cityByCode.get(city.cityCode) ?? [];
      list.push(city);
      cityByCode.set(city.cityCode, list);
    }
    const nameKey = normalizeLabel(city.name);
    if (nameKey) {
      const list = cityByName.get(nameKey) ?? [];
      list.push(city);
      cityByName.set(nameKey, list);
    }
  }

  const mallSummary = {
    alreadyValid: 0,
    toBackfill: 0,
    toNormalizeIdType: 0,
    toSyncDisplay: 0,
    ambiguous: 0,
    unresolved: 0,
  };
  const shopSummary = {
    alreadyValid: 0,
    toBackfill: 0,
    toNormalizeIdType: 0,
    toSyncDisplay: 0,
    ambiguous: 0,
    unresolved: 0,
  };

  const ambiguousRecords: RelationshipIssue[] = [];
  const unresolvedRecords: RelationshipIssue[] = [];
  const operations: MigrationOperation[] = [];

  const effectiveMallMap = new Map<string, { mall: RawMallRecord; city?: RawCityRecord }>();

  for (const mall of snapshot.malls) {
    const mallIdStr = toIdString(mall._id);
    const hasCityId = mall.cityId !== undefined && mall.cityId !== null && mall.cityId !== '';

    if (hasCityId) {
      const refIdStr = toIdString(mall.cityId);
      const parentCity = refIdStr ? cityById.get(refIdStr) : undefined;
      if (!parentCity) {
        mallSummary.unresolved++;
        unresolvedRecords.push({
          collection: 'malls',
          id: mallIdStr,
          name: mall.name,
          reason: `Referenced cityId "${String(mall.cityId)}" does not match any city`,
        });
        effectiveMallMap.set(mallIdStr, { mall });
        continue;
      }

      const canonicalCityId = toCanonicalObjectIdOrValue(refIdStr);
      const patch: Record<string, unknown> = {};
      if (hasValueChanged(mall.cityId, canonicalCityId)) {
        patch.cityId = canonicalCityId;
      }
      if (mall.city !== parentCity.name) {
        patch.city = parentCity.name;
      }
      if (mall.cityCode !== parentCity.cityCode) {
        patch.cityCode = parentCity.cityCode;
      }

      if (Object.keys(patch).length > 0) {
        const kind: OperationKind = patch.cityId !== undefined ? 'normalize_id' : 'sync_display';
        if (kind === 'normalize_id') {
          mallSummary.toNormalizeIdType++;
        } else {
          mallSummary.toSyncDisplay++;
        }
        operations.push({
          collection: 'malls',
          id: mallIdStr,
          filterId: mall._id,
          kind,
          set: patch,
          before: buildBeforeSnapshot(mall, patch),
        });
      } else {
        mallSummary.alreadyValid++;
      }

      effectiveMallMap.set(mallIdStr, { mall, city: parentCity });
      continue;
    }

    const codeNumber = Number(mall.cityCode);
    const hasPositiveCode = Number.isFinite(codeNumber) && codeNumber > 0;
    const codeMatches = hasPositiveCode ? cityByCode.get(codeNumber) ?? [] : [];
    const nameKey = normalizeLabel(mall.city);
    const nameMatches = nameKey ? cityByName.get(nameKey) ?? [] : [];

    let resolvedCity: RawCityRecord | undefined;

    if (codeMatches.length > 1) {
      mallSummary.ambiguous++;
      ambiguousRecords.push({
        collection: 'malls',
        id: mallIdStr,
        name: mall.name,
        reason: `Multiple cities share cityCode ${codeNumber}`,
        candidateIds: codeMatches.map((c) => toIdString(c._id)),
      });
    } else if (codeMatches.length === 1) {
      const codeCity = codeMatches[0];
      const codeCityId = toIdString(codeCity._id);
      if (
        nameMatches.length > 0 &&
        !nameMatches.some((c) => toIdString(c._id) === codeCityId)
      ) {
        mallSummary.ambiguous++;
        ambiguousRecords.push({
          collection: 'malls',
          id: mallIdStr,
          name: mall.name,
          reason: `cityCode ${codeNumber} and city name "${mall.city}" resolve to different cities`,
          candidateIds: [codeCityId, ...nameMatches.map((c) => toIdString(c._id))],
        });
      } else {
        resolvedCity = codeCity;
      }
    } else if (hasPositiveCode && nameMatches.length > 0) {
      mallSummary.ambiguous++;
      ambiguousRecords.push({
        collection: 'malls',
        id: mallIdStr,
        name: mall.name,
        reason: `cityCode ${codeNumber} matched no city while city name "${mall.city}" matched ${nameMatches.length} city record(s)`,
        candidateIds: nameMatches.map((c) => toIdString(c._id)),
      });
    } else if (nameMatches.length > 1) {
      mallSummary.ambiguous++;
      ambiguousRecords.push({
        collection: 'malls',
        id: mallIdStr,
        name: mall.name,
        reason: `Multiple cities match name "${mall.city}" without a disambiguating cityCode`,
        candidateIds: nameMatches.map((c) => toIdString(c._id)),
      });
    } else if (nameMatches.length === 1) {
      resolvedCity = nameMatches[0];
    } else {
      mallSummary.unresolved++;
      unresolvedRecords.push({
        collection: 'malls',
        id: mallIdStr,
        name: mall.name,
        reason: `No city found for city "${mall.city ?? ''}" / cityCode ${mall.cityCode ?? 'n/a'}`,
      });
    }

    if (resolvedCity) {
      const resolvedCityId = toIdString(resolvedCity._id);
      const patch: Record<string, unknown> = {
        cityId: toCanonicalObjectIdOrValue(resolvedCityId),
        city: resolvedCity.name,
        cityCode: resolvedCity.cityCode,
      };
      mallSummary.toBackfill++;
      operations.push({
        collection: 'malls',
        id: mallIdStr,
        filterId: mall._id,
        kind: 'backfill',
        set: patch,
        before: buildBeforeSnapshot(mall, patch),
      });
      effectiveMallMap.set(mallIdStr, { mall, city: resolvedCity });
    } else {
      effectiveMallMap.set(mallIdStr, { mall });
    }
  }

  const mallsByName = new Map<string, RawMallRecord[]>();
  for (const mall of snapshot.malls) {
    const nameKey = normalizeLabel(mall.name);
    if (nameKey) {
      const list = mallsByName.get(nameKey) ?? [];
      list.push(mall);
      mallsByName.set(nameKey, list);
    }
  }

  for (const shop of snapshot.shops) {
    const shopIdStr = toIdString(shop._id);
    const hasMallId = shop.mallId !== undefined && shop.mallId !== null && shop.mallId !== '';

    if (hasMallId) {
      const refIdStr = toIdString(shop.mallId);
      const entry = refIdStr ? effectiveMallMap.get(refIdStr) : undefined;
      if (!entry) {
        shopSummary.unresolved++;
        unresolvedRecords.push({
          collection: 'shops',
          id: shopIdStr,
          name: shop.name,
          reason: `Referenced mallId "${String(shop.mallId)}" does not match any mall`,
        });
        continue;
      }

      const canonicalMallId = toCanonicalObjectIdOrValue(refIdStr);
      const canonicalCity = entry.city?.name ?? entry.mall.city ?? shop.city;
      const patch: Record<string, unknown> = {};

      if (hasValueChanged(shop.mallId, canonicalMallId)) {
        patch.mallId = canonicalMallId;
      }
      if (shop.mallName !== entry.mall.name) {
        patch.mallName = entry.mall.name;
      }
      if (canonicalCity && shop.city !== canonicalCity) {
        patch.city = canonicalCity;
      }

      if (Object.keys(patch).length > 0) {
        const kind: OperationKind = patch.mallId !== undefined ? 'normalize_id' : 'sync_display';
        if (kind === 'normalize_id') {
          shopSummary.toNormalizeIdType++;
        } else {
          shopSummary.toSyncDisplay++;
        }
        operations.push({
          collection: 'shops',
          id: shopIdStr,
          filterId: shop._id,
          kind,
          set: patch,
          before: buildBeforeSnapshot(shop, patch),
        });
      } else {
        shopSummary.alreadyValid++;
      }
      continue;
    }

    const mallNameKey = normalizeLabel(shop.mallName);
    const allByName = mallNameKey ? mallsByName.get(mallNameKey) ?? [] : [];
    const shopCityKey = normalizeLabel(shop.city);

    const candidates = shopCityKey
      ? allByName.filter((candidate) => {
          const candidateEntry = effectiveMallMap.get(toIdString(candidate._id));
          const candidateCity = candidateEntry?.city?.name ?? candidate.city;
          return normalizeLabel(candidateCity) === shopCityKey;
        })
      : allByName;

    if (candidates.length > 1) {
      shopSummary.ambiguous++;
      ambiguousRecords.push({
        collection: 'shops',
        id: shopIdStr,
        name: shop.name,
        reason: `Multiple malls match "${shop.mallName ?? ''}"${shopCityKey ? ` in "${shop.city}"` : ''}`,
        candidateIds: candidates.map((m) => toIdString(m._id)),
      });
    } else if (candidates.length === 0) {
      shopSummary.unresolved++;
      unresolvedRecords.push({
        collection: 'shops',
        id: shopIdStr,
        name: shop.name,
        reason: `No mall found matching mallName "${shop.mallName ?? ''}"${shopCityKey ? ` in "${shop.city}"` : ''}`,
      });
    } else {
      const targetMall = candidates[0];
      const targetMallIdStr = toIdString(targetMall._id);
      const targetEntry = effectiveMallMap.get(targetMallIdStr);
      const canonicalCity = targetEntry?.city?.name ?? targetMall.city ?? shop.city;

      const patch: Record<string, unknown> = {
        mallId: toCanonicalObjectIdOrValue(targetMallIdStr),
        mallName: targetMall.name,
      };
      if (canonicalCity) {
        patch.city = canonicalCity;
      }

      shopSummary.toBackfill++;
      operations.push({
        collection: 'shops',
        id: shopIdStr,
        filterId: shop._id,
        kind: 'backfill',
        set: patch,
        before: buildBeforeSnapshot(shop, patch),
      });
    }
  }

  return {
    counts,
    mallSummary,
    shopSummary,
    ambiguousRecords,
    unresolvedRecords,
    operations,
  };
}

export function createRollbackManifest(
  plan: MigrationPlan,
  createdAt = new Date().toISOString(),
): RollbackManifest {
  return {
    createdAt,
    countsBefore: { ...plan.counts },
    operations: plan.operations.map((op) => ({
      collection: op.collection,
      id: op.id,
      filterId: op.filterId,
      set: { ...op.before.set },
      unset: [...op.before.unset],
    })),
  };
}

/**
 * Execute an idempotent migration run against an adapter and verify post-apply idempotency
 * and record-count preservation.
 */
export async function applyRelationshipMigration(adapter: RelationshipStoreAdapter): Promise<{
  plan: MigrationPlan;
  manifest: RollbackManifest;
  countsAfter: CollectionCounts;
  countsPreserved: boolean;
  idempotentAfterApply: boolean;
}> {
  const beforeSnapshot = await adapter.readSnapshot();
  const plan = planRelationshipMigration(beforeSnapshot);
  const manifest = createRollbackManifest(plan);

  if (plan.operations.length > 0) {
    await adapter.applyOperations(plan.operations);
  }

  const afterSnapshot = await adapter.readSnapshot();
  const verificationPlan = planRelationshipMigration(afterSnapshot);

  const countsAfter = verificationPlan.counts;
  const countsPreserved =
    countsAfter.cities === plan.counts.cities &&
    countsAfter.malls === plan.counts.malls &&
    countsAfter.shops === plan.counts.shops;

  return {
    plan,
    manifest,
    countsAfter,
    countsPreserved,
    idempotentAfterApply: verificationPlan.operations.length === 0,
  };
}

/**
 * Restore pre-migration state from a rollback manifest and check record counts remain unchanged.
 */
export async function rollbackRelationshipMigration(
  adapter: RelationshipStoreAdapter,
  manifest: RollbackManifest,
): Promise<{
  restoredCount: number;
  countsAfterRollback: CollectionCounts;
  countsPreserved: boolean;
}> {
  if (manifest.operations.length > 0) {
    await adapter.applyRollback(manifest.operations);
  }
  const countsAfterRollback = await adapter.readCounts();
  const countsPreserved =
    countsAfterRollback.cities === manifest.countsBefore.cities &&
    countsAfterRollback.malls === manifest.countsBefore.malls &&
    countsAfterRollback.shops === manifest.countsBefore.shops;

  return {
    restoredCount: manifest.operations.length,
    countsAfterRollback,
    countsPreserved,
  };
}

export function serializeManifest(manifest: RollbackManifest): string {
  return JSON.stringify(
    manifest,
    (_key, value: unknown) => {
      if (value instanceof Types.ObjectId) {
        return { __bsonType: 'ObjectId', value: value.toHexString() };
      }
      return value;
    },
    2,
  );
}

export function deserializeManifest(raw: string): RollbackManifest {
  return JSON.parse(raw, (_key, value: unknown) => {
    if (
      value &&
      typeof value === 'object' &&
      '__bsonType' in value &&
      (value as { __bsonType?: unknown }).__bsonType === 'ObjectId' &&
      'value' in value &&
      typeof (value as { value?: unknown }).value === 'string'
    ) {
      return new Types.ObjectId((value as { value: string }).value);
    }
    return value;
  }) as RollbackManifest;
}

/**
 * Build a MongoDB native-collection adapter that reads raw BSON values without Mongoose
 * implicit casting so string-vs-ObjectId inconsistencies are detected and migrated safely.
 */
export function createMongoRelationshipAdapter(): RelationshipStoreAdapter {
  return {
    async readSnapshot(): Promise<RelationshipSnapshot> {
      const [cities, malls, shops] = await Promise.all([
        CityModel.collection.find({}).toArray(),
        MallModel.collection.find({}).toArray(),
        ShopModel.collection.find({}).toArray(),
      ]);
      return {
        cities: cities as unknown as RawCityRecord[],
        malls: malls as unknown as RawMallRecord[],
        shops: shops as unknown as RawShopRecord[],
      };
    },

    async readCounts(): Promise<CollectionCounts> {
      const [cities, malls, shops] = await Promise.all([
        CityModel.collection.countDocuments({}),
        MallModel.collection.countDocuments({}),
        ShopModel.collection.countDocuments({}),
      ]);
      return { cities, malls, shops };
    },

    async applyOperations(operations: MigrationOperation[]): Promise<void> {
      const mallOps: AnyBulkWriteOperation[] = [];
      const shopOps: AnyBulkWriteOperation[] = [];

      for (const op of operations) {
        const write: AnyBulkWriteOperation = {
          updateOne: {
            filter: { _id: op.filterId as Types.ObjectId },
            update: { $set: op.set },
          },
        };
        if (op.collection === 'malls') {
          mallOps.push(write);
        } else {
          shopOps.push(write);
        }
      }

      if (mallOps.length > 0) {
        await MallModel.collection.bulkWrite(mallOps, { ordered: true });
      }
      if (shopOps.length > 0) {
        await ShopModel.collection.bulkWrite(shopOps, { ordered: true });
      }
    },

    async applyRollback(entries: RollbackEntry[]): Promise<void> {
      const mallOps: AnyBulkWriteOperation[] = [];
      const shopOps: AnyBulkWriteOperation[] = [];

      for (const entry of entries) {
        const updateDoc: Record<string, unknown> = {};
        if (Object.keys(entry.set).length > 0) {
          updateDoc.$set = entry.set;
        }
        if (entry.unset.length > 0) {
          updateDoc.$unset = Object.fromEntries(entry.unset.map((key) => [key, '']));
        }
        if (Object.keys(updateDoc).length === 0) continue;

        const write: AnyBulkWriteOperation = {
          updateOne: {
            filter: { _id: entry.filterId as Types.ObjectId },
            update: updateDoc,
          },
        };
        if (entry.collection === 'malls') {
          mallOps.push(write);
        } else {
          shopOps.push(write);
        }
      }

      if (mallOps.length > 0) {
        await MallModel.collection.bulkWrite(mallOps, { ordered: true });
      }
      if (shopOps.length > 0) {
        await ShopModel.collection.bulkWrite(shopOps, { ordered: true });
      }
    },
  };
}
