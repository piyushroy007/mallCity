import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { CityModel } from '../src/models/city.model';
import { buildMallFilter, resolveCityReference } from '../src/services/catalog-relationship.service';
import {
  buildCityListFilter,
  createCityRecord,
  findCityForCheck,
  listCities,
} from '../src/services/city.service';
import { createCitySchema, listCitiesSchema, updateCitySchema } from '../src/validators/city.validator';
import { ApiError } from '../src/utils/ApiError';

describe('MC-016 City schema, normalization, aliases, and disambiguation', () => {
  it('populates Gurugram/Gurgaon defaults, aliases, slug, region, timezone, and hides internal keys in toJSON', async () => {
    const city = new CityModel({
      name: 'Gurugram',
      cityCode: 101,
      state: 'Haryana',
      center: {
        type: 'Point',
        coordinates: [77.0266, 28.4595],
      },
    });

    await city.validate();

    assert.equal(city.displayName, 'Gurgaon');
    assert.equal(city.slug, 'gurugram');
    assert.equal(city.countryCode, 'IN');
    assert.equal(city.timezone, 'Asia/Kolkata');
    assert.equal(city.stateKey, 'haryana');
    assert.equal(city.isActive, true);
    assert.deepEqual(city.aliases, ['Gurugram', 'Gurgaon']);
    assert.deepEqual(city.normalizedAliases, ['gurugram', 'gurgaon']);

    const json = city.toJSON() as unknown as Record<string, unknown>;
    assert.equal(typeof json.id, 'string');
    assert.equal(json.displayName, 'Gurgaon');
    assert.equal(json.slug, 'gurugram');
    assert.equal(json.countryCode, 'IN');
    assert.equal(json.timezone, 'Asia/Kolkata');
    assert.equal(json.isActive, true);
    assert.equal('stateKey' in json, false);
    assert.equal('normalizedAliases' in json, false);
  });

  it('normalizes Bengaluru/Mumbai/Chennai aliases and supports international cities with valid timezones', async () => {
    const pairs = [
      { input: 'Bengaluru', expectedAlias: 'Bangalore' },
      { input: 'Mumbai', expectedAlias: 'Bombay' },
      { input: 'Chennai', expectedAlias: 'Madras' },
    ];
    for (const pair of pairs) {
      const city = new CityModel({ name: pair.input, cityCode: 200, state: 'TestState' });
      await city.validate();
      assert.ok(city.aliases?.includes(pair.expectedAlias), `Expected ${pair.expectedAlias} for ${pair.input}`);
      assert.ok(city.normalizedAliases.includes(pair.expectedAlias.toLowerCase()));
    }

    const dubai = new CityModel({
      name: 'Dubai',
      cityCode: 301,
      state: 'Dubai',
      countryCode: 'ae',
      timezone: 'Asia/Dubai',
    });
    await dubai.validate();
    assert.equal(dubai.countryCode, 'AE');
    assert.equal(dubai.slug, 'dubai');
    assert.equal(dubai.center, undefined);

    const missingIntlTz = new CityModel({
      name: 'London',
      cityCode: 302,
      state: 'England',
      countryCode: 'GB',
    });
    await assert.rejects(() => missingIntlTz.validate(), /timezone/i);

    const invalidTz = new CityModel({
      name: 'Mars City',
      cityCode: 303,
      state: 'Olympus',
      countryCode: 'IN',
      timezone: 'Mars/Olympus',
    });
    await assert.rejects(() => invalidTz.validate(), /timezone/i);

    const badCenter = new CityModel({
      name: 'Bad Coords',
      cityCode: 304,
      state: 'Haryana',
      center: { type: 'Point', coordinates: [200, 95] },
    });
    await assert.rejects(() => badCenter.validate(), /center/i);
  });

  it('declares unique country/state/slug, normalizedAliases, active listing, and sparse 2dsphere indexes', () => {
    const indexes = CityModel.schema.indexes();
    const byKey = new Map(indexes.map(([fields, opts]) => [JSON.stringify(fields), opts ?? {}]));

    const regionSlugOpts = byKey.get(JSON.stringify({ countryCode: 1, stateKey: 1, slug: 1 })) as
      | { unique?: boolean; partialFilterExpression?: unknown }
      | undefined;
    assert.ok(regionSlugOpts, 'Expected compound unique index on countryCode/stateKey/slug');
    assert.equal(regionSlugOpts.unique, true);
    assert.ok(regionSlugOpts.partialFilterExpression);

    assert.ok(byKey.has(JSON.stringify({ normalizedAliases: 1 })));
    assert.ok(byKey.has(JSON.stringify({ isActive: 1, name: 1 })));
    assert.ok(byKey.has(JSON.stringify({ name: 1, state: 1 })));
    const geoOpts = byKey.get(JSON.stringify({ center: '2dsphere' })) as { sparse?: boolean } | undefined;
    assert.equal(geoOpts?.sparse, true);
  });

  it('validates city query, create, and update payloads with Joi', () => {
    const queryCheck = listCitiesSchema.validate({
      query: { q: '  Gurgaon ', countryCode: 'in', includeInactive: 'true' },
    });
    assert.equal(queryCheck.error, undefined);
    assert.equal(queryCheck.value.query.countryCode, 'IN');

    const badCreate = createCitySchema.validate({
      body: {
        name: 'Dubai',
        cityCode: 301,
        state: 'Dubai',
        countryCode: 'AE',
        timezone: 'Invalid/Zone',
      },
    });
    assert.ok(badCreate.error);

    const goodUpdate = updateCitySchema.validate({
      params: { cityId: new Types.ObjectId().toHexString() },
      body: { isActive: false, center: null },
    });
    assert.equal(goodUpdate.error, undefined);
  });

  it('resolves aliases, disambiguates duplicate city names, hides inactive cities, and checks conflicts', async (t) => {
    const gurugram = new CityModel({
      name: 'Gurugram',
      cityCode: 101,
      state: 'Haryana',
      countryCode: 'IN',
      isActive: true,
    });
    const aurangabadMh = new CityModel({
      name: 'Aurangabad',
      cityCode: 201,
      state: 'Maharashtra',
      countryCode: 'IN',
      isActive: true,
    });
    const aurangabadBr = new CityModel({
      name: 'Aurangabad',
      cityCode: 202,
      state: 'Bihar',
      countryCode: 'IN',
      isActive: true,
    });
    const inactiveCity = new CityModel({
      name: 'Archived Nagar',
      cityCode: 299,
      state: 'Haryana',
      countryCode: 'IN',
      isActive: false,
    });
    const store = [gurugram, aurangabadMh, aurangabadBr, inactiveCity];
    await Promise.all(store.map((doc) => doc.validate()));

    const origFind = CityModel.find;
    const origFindOne = CityModel.findOne;
    const origFindById = CityModel.findById;
    const origSave = CityModel.prototype.save;

    t.after(() => {
      CityModel.find = origFind;
      CityModel.findOne = origFindOne;
      CityModel.findById = origFindById;
      CityModel.prototype.save = origSave;
    });

    const matchesFilter = (doc: Record<string, unknown>, filter: Record<string, unknown>): boolean => {
      for (const [key, expected] of Object.entries(filter)) {
        if (key === '$and' && Array.isArray(expected)) {
          if (!expected.every((branch) => matchesFilter(doc, branch as Record<string, unknown>))) return false;
          continue;
        }
        if (key === '$or' && Array.isArray(expected)) {
          if (!expected.some((branch) => matchesFilter(doc, branch as Record<string, unknown>))) return false;
          continue;
        }
        const actual = doc[key];
        if (expected && typeof expected === 'object' && !(expected instanceof RegExp)) {
          const ops = expected as Record<string, unknown>;
          if ('$ne' in ops && actual === ops.$ne) return false;
          if ('$exists' in ops && (actual !== undefined) !== Boolean(ops.$exists)) return false;
          continue;
        }
        if (Array.isArray(actual)) {
          const hit = actual.some((item) =>
            expected instanceof RegExp ? expected.test(String(item)) : item === expected,
          );
          if (!hit) return false;
          continue;
        }
        if (expected instanceof RegExp) {
          if (typeof actual !== 'string' || !expected.test(actual)) return false;
        } else if (actual !== expected) {
          return false;
        }
      }
      return true;
    };

    (CityModel as unknown as Record<string, unknown>).find = (filter: Record<string, unknown>) => {
      const rows = store.filter((doc) => matchesFilter(doc as unknown as Record<string, unknown>, filter));
      const wrap = (items: typeof store) => ({
        sort: () => wrap(items),
        select: () => wrap(items),
        lean: async () => items,
        then: (resolve: (v: typeof store) => void, reject?: (e: unknown) => void) =>
          Promise.resolve(items).then(resolve, reject),
      });
      return wrap(rows);
    };
    (CityModel as unknown as Record<string, unknown>).findOne = async (filter: Record<string, unknown>) =>
      store.find((doc) => matchesFilter(doc as unknown as Record<string, unknown>, filter)) ?? null;
    (CityModel as unknown as Record<string, unknown>).findById = async (id: unknown) =>
      store.find((doc) => String(doc._id) === String(id)) ?? null;
    CityModel.prototype.save = async function () {
      store.push(this as typeof gurugram);
      return this;
    };

    // Search "Gurgaon" resolves canonical Gurugram via normalizedAliases index filter.
    const gurgaonHits = await listCities({ q: 'Gurgaon' });
    assert.equal(gurgaonHits.length, 1);
    assert.equal(gurgaonHits[0].name, 'Gurugram');

    // Inactive city is excluded by default and included when includeInactive=true.
    assert.equal((await listCities({ q: 'Archived' })).length, 0);
    assert.equal((await listCities({ q: 'Archived', includeInactive: true })).length, 1);

    // Same-name cities in different states disambiguate cleanly by state.
    const aurangabadAll = await listCities({ q: 'Aurangabad' });
    assert.equal(aurangabadAll.length, 2);
    const aurangabadBihar = await listCities({ q: 'Aurangabad', state: 'Bihar', countryCode: 'IN' });
    assert.equal(aurangabadBihar.length, 1);
    assert.equal(aurangabadBihar[0].cityCode, 202);

    // Check-city resolves by slug or alias as well as cityCode.
    const slugLookup = await findCityForCheck('gurgaon');
    assert.equal(slugLookup.value, true);
    assert.equal(slugLookup.name, 'Gurugram');
    assert.equal(slugLookup.slug, 'gurugram');

    // Duplicate (countryCode, stateKey, slug) is rejected with 409 Conflict, while different state succeeds.
    await assert.rejects(
      () =>
        createCityRecord({
          name: 'Gurugram',
          cityCode: 999,
          state: 'Haryana',
          countryCode: 'IN',
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    const aurangabadUs = await createCityRecord({
      name: 'Aurangabad',
      cityCode: 401,
      state: 'Maharashtra',
      countryCode: 'US',
      timezone: 'America/New_York',
    });
    assert.equal(aurangabadUs.countryCode, 'US');

    // Relationship filter and reference resolver resolve "Gurgaon" alias to Gurugram's _id.
    const resolvedFromAlias = await resolveCityReference({ city: 'Gurgaon' });
    assert.equal(String(resolvedFromAlias._id), String(gurugram._id));

    const mallFilterFromAlias = await buildMallFilter({ city: 'Gurgaon' });
    assert.ok(JSON.stringify(mallFilterFromAlias).includes(String(gurugram._id)));

    // Verify public city filter shape includes active visibility constraint.
    const activeFilter = buildCityListFilter({});
    assert.deepEqual(activeFilter, { isActive: { $ne: false } });
  });
});
