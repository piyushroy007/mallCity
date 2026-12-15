import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Request, Response } from 'express';
import { MallDTO, PagedResponseDTO, ShopDTO } from '@mallcity/shared';
import { getAllMalls } from '../src/controllers/mall.controller';
import { getAllShops } from '../src/controllers/shop.controller';
import { validate } from '../src/middlewares/validate.middleware';
import { MallModel } from '../src/models/mall.model';
import { ShopModel } from '../src/models/shop.model';
import { listMallsPaged } from '../src/services/mall.service';
import { listShopsPaged } from '../src/services/shop.service';
import { listMallsSchema } from '../src/validators/mall.validator';
import { listShopsSchema } from '../src/validators/shop.validator';
import { ApiError } from '../src/utils/ApiError';
import { CityModel } from '../src/models/city.model';
import { listMalls } from '../src/services/mall.service';

function invokeController(
  handler: (req: Request, res: Response, next: (err?: unknown) => void) => unknown,
  query: Record<string, unknown>,
): Promise<{ status: number; body: unknown }> {
  return new Promise((resolve, reject) => {
    let status = 200;
    const req = { query, params: {}, body: {} } as unknown as Request;
    const res = {
      status(code: number) {
        status = code;
        return this;
      },
      json(payload: unknown) {
        resolve({ status, body: payload });
        return this;
      },
    } as unknown as Response;
    Promise.resolve(handler(req, res, (err?: unknown) => {
      if (err) reject(err);
    })).catch(reject);
  });
}

function serializeFilterWithRegex(value: unknown): string {
  return JSON.stringify(value, (_k, v) => (v instanceof RegExp ? v.source : v));
}

function makeFakeMallDoc(id: string, name: string, city = 'Gurugram', status = 'ACTIVE') {
  const payload = {
    id,
    _id: id,
    name,
    slug: `${name.toLowerCase().replace(/\s+/g, '-')}-${id}`,
    city,
    cityCode: 101,
    description: 'Mall',
    address: 'NH 48',
    mallImg: 'img.jpg',
    noOffloor: 3,
    status,
  };
  return {
    ...payload,
    toJSON: () => payload,
  };
}

function makeFakeShopDoc(id: string, name: string, status = 'ACTIVE', floorCodes = ['L1']) {
  const payload = {
    id,
    _id: id,
    name,
    slug: `${name.toLowerCase().replace(/\s+/g, '-')}-${id}`,
    city: 'Gurugram',
    mallId: '507f1f77bcf86cd799439011',
    mallName: 'Ambience Mall',
    floorNo: floorCodes[0],
    floorCodes,
    shopType: 'Shoes',
    description: 'Outlet',
    shopImg: 'shop.jpg',
    status,
  };
  return {
    ...payload,
    toJSON: () => payload,
  };
}

describe('MC-008: Server-Side Bounded Pagination, Tie-Breaking Sort, Filters & Legacy Clients', () => {
  it('validates bounded page sizes (1..100) and rejects out-of-range parameters with 400', async () => {
    const runValidate = (schema: typeof listMallsSchema | typeof listShopsSchema, query: Record<string, unknown>) =>
      new Promise<unknown>((resolve) => {
        const req = { query, params: {}, body: {} } as unknown as Request;
        const res = {} as Response;
        validate(schema)(req, res, (err?: unknown) => resolve(err ?? null));
      });

    const errLimitHigh = await runValidate(listShopsSchema, { page: '1', limit: '101' });
    assert.ok(errLimitHigh instanceof ApiError && errLimitHigh.statusCode === 400);

    const errPageZero = await runValidate(listMallsSchema, { page: '0', limit: '10' });
    assert.ok(errPageZero instanceof ApiError && errPageZero.statusCode === 400);

    const errLimitZero = await runValidate(listShopsSchema, { limit: '0' });
    assert.ok(errLimitZero instanceof ApiError && errLimitZero.statusCode === 400);

    const ok = await runValidate(listShopsSchema, {
      page: '2',
      limit: '100',
      q: 'Nike',
      status: 'DRAFT',
    });
    assert.equal(ok, null);
  });

  it('paginates duplicate names deterministically by { name: 1, _id: 1 }, handles empty & final pages, and supports legacy arrays', async () => {
    // 5 identical-name stores to prove deterministic _id tie-breaking across page boundaries
    const dataset = [
      makeFakeShopDoc('507f1f77bcf86cd799439101', 'Zara'),
      makeFakeShopDoc('507f1f77bcf86cd799439102', 'Zara'),
      makeFakeShopDoc('507f1f77bcf86cd799439103', 'Zara'),
      makeFakeShopDoc('507f1f77bcf86cd799439104', 'Zara'),
      makeFakeShopDoc('507f1f77bcf86cd799439105', 'Zara'),
    ];

    const origCount = ShopModel.countDocuments;
    const origFind = ShopModel.find;
    const origMallFind = MallModel.find;

    try {
      (MallModel as unknown as { find: () => unknown }).find = () =>
        Object.assign(Promise.resolve([]), {
          select: () => ({ lean: async () => [] }),
        });

      let lastSort: Record<string, number> | null = null;
      (ShopModel as unknown as { countDocuments: () => Promise<number> }).countDocuments = async () =>
        dataset.length;
      (ShopModel as unknown as { find: () => unknown }).find = () => ({
        sort: (sortSpec: Record<string, number>) => {
          lastSort = sortSpec;
          const sorted = [...dataset].sort((a, b) =>
            a.name.localeCompare(b.name) || a._id.localeCompare(b._id),
          );
          const chain = {
            _skip: 0,
            _limit: sorted.length,
            skip(n: number) {
              this._skip = n;
              return this;
            },
            limit(n: number) {
              this._limit = n;
              return this;
            },
            then(resolve: (v: unknown) => unknown) {
              return Promise.resolve(resolve(sorted.slice(this._skip, this._skip + this._limit)));
            },
          };
          return chain;
        },
      });

      const page1 = await listShopsPaged({ includeUnpublished: true, page: 1, limit: 2 });
      const page2 = await listShopsPaged({ includeUnpublished: true, page: 2, limit: 2 });
      const finalPage = await listShopsPaged({ includeUnpublished: true, page: 3, limit: 2 });
      const emptyPage = await listShopsPaged({ includeUnpublished: true, page: 4, limit: 2 });

      assert.deepEqual(lastSort, { name: 1, _id: 1 });
      assert.equal(page1.items.length, 2);
      assert.equal(page2.items.length, 2);
      assert.equal(finalPage.items.length, 1);
      assert.equal(emptyPage.items.length, 0);

      // No duplicates or omissions across all 3 pages of identical "Zara" names
      const allIds = [...page1.items, ...page2.items, ...finalPage.items].map((s) => s.id);
      assert.deepEqual(allIds, [
        '507f1f77bcf86cd799439101',
        '507f1f77bcf86cd799439102',
        '507f1f77bcf86cd799439103',
        '507f1f77bcf86cd799439104',
        '507f1f77bcf86cd799439105',
      ]);

      assert.deepEqual(finalPage.meta, {
        page: 3,
        limit: 2,
        total: 5,
        totalPages: 3,
        hasNextPage: false,
        hasPrevPage: true,
      });
      assert.deepEqual(emptyPage.meta, {
        page: 4,
        limit: 2,
        total: 5,
        totalPages: 3,
        hasNextPage: false,
        hasPrevPage: true,
      });

      // Controller preserves raw array for legacy unpaged clients & envelope for paged callers
      const legacyCtx = await invokeController(getAllShops, { includeUnpublished: 'true' });
      const legacyBody = legacyCtx.body as ShopDTO[];
      assert.ok(Array.isArray(legacyBody));
      assert.equal(legacyBody.length, 5);

      const pagedCtx = await invokeController(getAllShops, {
        includeUnpublished: 'true',
        page: '2',
        limit: '2',
      });
      const pagedBody = pagedCtx.body as PagedResponseDTO<ShopDTO>;
      assert.ok(!Array.isArray(pagedBody));
      assert.equal(pagedBody.meta.page, 2);
      assert.equal(pagedBody.items.length, 2);
    } finally {
      ShopModel.countDocuments = origCount;
      ShopModel.find = origFind;
      MallModel.find = origMallFind;
    }
  });

  it('applies filters before paging on Malls (including 0-match empty state and legacy array mode)', async () => {
    const dataset = [
      makeFakeMallDoc('507f1f77bcf86cd799439201', 'Ambience Mall', 'Gurugram', 'ACTIVE'),
      makeFakeMallDoc('507f1f77bcf86cd799439202', 'Draft Mall One', 'Gurugram', 'DRAFT'),
      makeFakeMallDoc('507f1f77bcf86cd799439203', 'MGF Metropolitan', 'Gurugram', 'ACTIVE'),
    ];

    const origCount = MallModel.countDocuments;
    const origFind = MallModel.find;
    const origCityFind = CityModel.find;

    try {
      (CityModel as unknown as { find: () => unknown }).find = () => ({
        select: () => ({ lean: async () => [] }),
      });
      const matchFilter = (doc: ReturnType<typeof makeFakeMallDoc>, filter: Record<string, unknown>): boolean => {
        const str = serializeFilterWithRegex(filter);
        if (str.includes('DRAFT')) return doc.status === 'DRAFT';
        if (str.includes('NONEXISTENT')) return false;
        return true;
      };

      (MallModel as unknown as { countDocuments: (f: Record<string, unknown>) => Promise<number> }).countDocuments =
        async (filter) => dataset.filter((d) => matchFilter(d, filter)).length;
      (MallModel as unknown as { find: (f: Record<string, unknown>) => unknown }).find = (filter) => ({
        sort: () => {
          const matched = dataset.filter((d) => matchFilter(d, filter));
          const chain = {
            _skip: 0,
            _limit: matched.length,
            skip(n: number) {
              this._skip = n;
              return this;
            },
            limit(n: number) {
              this._limit = n;
              return this;
            },
            then(resolve: (v: unknown) => unknown) {
              return Promise.resolve(resolve(matched.slice(this._skip, this._skip + this._limit)));
            },
          };
          return chain;
        },
      });

      const draftPage = await listMallsPaged({
        includeUnpublished: true,
        status: 'DRAFT',
        page: 1,
        limit: 10,
      });
      assert.equal(draftPage.meta.total, 1);
      assert.equal(draftPage.items[0].name, 'Draft Mall One');

      const noMatch = await listMallsPaged({ q: 'NONEXISTENT', page: 1, limit: 10 });
      assert.equal(noMatch.items.length, 0);
      assert.deepEqual(noMatch.meta, {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      });

      const mallCtx = await invokeController(getAllMalls, {
        includeUnpublished: 'true',
        page: '1',
        limit: '2',
      });
      const mallPagedBody = mallCtx.body as PagedResponseDTO<MallDTO>;
      assert.equal(mallPagedBody.meta.total, 3);
      assert.equal(mallPagedBody.meta.totalPages, 2);
      assert.equal(mallPagedBody.items.length, 2);

      const legacyMallCtx = await invokeController(getAllMalls, { includeUnpublished: 'true' });
      assert.ok(Array.isArray(legacyMallCtx.body));
    } finally {
      MallModel.countDocuments = origCount;
      MallModel.find = origFind;
      CityModel.find = origCityFind;
    }
  });

  it('enriches activeShopCount and supports sort=stores descending with { name: 1, _id: 1 } tie-break', async () => {
    const dataset = [
      makeFakeMallDoc('507f1f77bcf86cd799439301', 'Alpha Mall', 'Gurugram', 'ACTIVE'),
      makeFakeMallDoc('507f1f77bcf86cd799439302', 'Beta Mall', 'Gurugram', 'ACTIVE'),
      makeFakeMallDoc('507f1f77bcf86cd799439303', 'Gamma Mall', 'Gurugram', 'ACTIVE'),
    ];
    const origMallFind = MallModel.find;
    const origShopAggregate = ShopModel.aggregate;

    try {
      (MallModel as unknown as { find: () => unknown }).find = () => ({
        sort: () => Promise.resolve(dataset),
      });
      (ShopModel as unknown as { aggregate: () => Promise<unknown[]> }).aggregate = async () => [
        { _id: '507f1f77bcf86cd799439301', count: 2 },
        { _id: '507f1f77bcf86cd799439302', count: 8 },
        { _id: '507f1f77bcf86cd799439303', count: 8 },
      ];

      const sorted = await listMalls({ sort: 'stores' });
      assert.deepEqual(
        sorted.map((m) => ({ name: m.name, count: m.activeShopCount })),
        [
          { name: 'Beta Mall', count: 8 },
          { name: 'Gamma Mall', count: 8 },
          { name: 'Alpha Mall', count: 2 },
        ],
      );
    } finally {
      MallModel.find = origMallFind;
      ShopModel.aggregate = origShopAggregate;
    }
  });
});
