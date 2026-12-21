import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import {
  CATALOG_STATUSES,
  DatedExceptionDTO,
  evaluateOpeningStatus,
  validateDatedExceptions,
  validateWeeklySchedule,
  WeekdayScheduleDTO,
} from '@mallcity/shared';
import { BrandModel } from '../src/models/brand.model';
import { CityModel } from '../src/models/city.model';
import { MallDocument, MallModel } from '../src/models/mall.model';
import { ShopDocument, ShopModel } from '../src/models/shop.model';
import { getMallOverview, listMalls } from '../src/services/mall.service';
import { getShopDetail, listShops, updateShopRecord } from '../src/services/shop.service';
import { parseDateQueryParam } from '../src/utils/queryParams';
import { getMallOverviewSchema, listMallsSchema } from '../src/validators/mall.validator';
import { listShopsSchema } from '../src/validators/shop.validator';

describe('MC-021 Hours model, timezone evaluation, inheritance, exceptions, and openNow filters', () => {
  it('validates weekly schedules, overnight spillovers, dated exceptions, and Mongoose hooks', () => {
    const validSchedule: WeekdayScheduleDTO[] = [
      { day: 'MON', intervals: [{ open: '10:00', close: '22:00' }] },
      { day: 'FRI', intervals: [{ open: '22:00', close: '02:00', endsNextDay: true }] },
      { day: 'SAT', intervals: [{ open: '11:00', close: '23:00' }] },
      { day: 'SUN', isClosed: true, intervals: [] },
    ];
    assert.deepEqual(validateWeeklySchedule(validSchedule), []);

    const crossDayOverlap = validateWeeklySchedule([
      { day: 'FRI', intervals: [{ open: '22:00', close: '02:00', endsNextDay: true }] },
      { day: 'SAT', intervals: [{ open: '01:00', close: '10:00' }] },
    ]);
    assert.ok(crossDayOverlap.some((err) => err.includes('overlaps with SAT')));

    const sameDayOverlap = validateWeeklySchedule([
      {
        day: 'MON',
        intervals: [
          { open: '10:00', close: '15:00' },
          { open: '14:30', close: '20:00' },
        ],
      },
    ]);
    assert.ok(sameDayOverlap.some((err) => err.includes('overlap')));

    const invalidExceptions = validateDatedExceptions([
      { date: '2026-02-30', isClosed: true },
      { date: '2026-10-02', isClosed: true, intervals: [{ open: '10:00', close: '18:00' }] },
    ] as DatedExceptionDTO[]);
    assert.equal(invalidExceptions.length, 2);
  });

  it('rejects invalid weekly schedules and exceptions during MallModel/ShopModel validation', async () => {
    const cityId = new Types.ObjectId();
    const badMall = new MallModel({
      name: 'Invalid Hours Mall',
      cityId,
      city: 'Gurugram',
      cityCode: 101,
      description: 'Test validation',
      noOffloor: 2,
      address: 'NH 48',
      mallImg: 'assets/images/m1.jpg',
      openingHours: [
        { day: 'SUN', intervals: [{ open: '22:00', close: '20:00', endsNextDay: false }] },
      ],
    });
    await assert.rejects(async () => badMall.validate(), /must be after open|endsNextDay/i);

    const badShop = new ShopModel({
      name: 'Bad Exception Outlet',
      city: 'Gurugram',
      mallName: 'Ambience Mall',
      mallId: new Types.ObjectId(),
      shopNumber: 'G-10',
      floorNo: 'G',
      description: 'Outlet',
      shopType: 'Apparel',
      shopImg: 'assets/images/m1.jpg',
      hoursMode: 'OVERRIDE',
      exceptions: [{ date: '2026-13-01', isClosed: true }],
    });
    await assert.rejects(async () => badShop.validate(), /Invalid exception date/i);
  });

  it('evaluates opening status precedence, boundaries, overnight spillover, timezone, and closures', () => {
    const mallWeeklyHours: WeekdayScheduleDTO[] = [
      { day: 'MON', intervals: [{ open: '10:00', close: '21:30' }] },
      { day: 'FRI', intervals: [{ open: '22:00', close: '02:00', endsNextDay: true }] },
      { day: 'SAT', intervals: [{ open: '10:00', close: '23:00' }] },
      { day: 'SUN', intervals: [{ open: '11:00', close: '22:00' }] },
    ];
    const outletOverrideSun: WeekdayScheduleDTO[] = [
      { day: 'SUN', isClosed: true, intervals: [] },
    ];
    const mallExceptions: DatedExceptionDTO[] = [
      { date: '2026-10-02', isClosed: true, reason: 'Gandhi Jayanti' },
    ];
    const outletExceptions: DatedExceptionDTO[] = [
      {
        date: '2026-10-02',
        isClosed: false,
        intervals: [{ open: '12:00', close: '18:00' }],
        reason: 'Special holiday pop-up',
      },
    ];

    // Monday 10:00 IST (04:30 UTC) -> inclusive start -> OPEN from MALL_SCHEDULE
    const monStart = evaluateOpeningStatus({
      now: new Date('2026-10-05T04:30:00Z'),
      timezone: 'Asia/Kolkata',
      entityStatus: CATALOG_STATUSES.ACTIVE,
      mallStatus: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'INHERIT',
      mallWeeklyHours,
    });
    assert.equal(monStart.status, 'OPEN');
    assert.equal(monStart.source, 'MALL_SCHEDULE');
    assert.equal(monStart.localDate, '2026-10-05');
    assert.equal(monStart.localTime, '10:00');

    // Monday 21:30 IST (16:00 UTC) -> exclusive end -> CLOSED
    const monEnd = evaluateOpeningStatus({
      now: new Date('2026-10-05T16:00:00Z'),
      timezone: 'Asia/Kolkata',
      entityStatus: CATALOG_STATUSES.ACTIVE,
      mallStatus: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'INHERIT',
      mallWeeklyHours,
    });
    assert.equal(monEnd.status, 'CLOSED');
    assert.equal(monEnd.isOpen, false);

    // Saturday 01:30 IST (Fri 20:00 UTC) -> Friday overnight interval -> OPEN
    const overnightOpen = evaluateOpeningStatus({
      now: new Date('2026-10-09T20:00:00Z'),
      timezone: 'Asia/Kolkata',
      entityStatus: CATALOG_STATUSES.ACTIVE,
      mallStatus: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'INHERIT',
      mallWeeklyHours,
    });
    assert.equal(overnightOpen.status, 'OPEN');
    assert.equal(overnightOpen.localDate, '2026-10-10');
    assert.equal(overnightOpen.localTime, '01:30');

    // Saturday 02:00 IST (Fri 20:30 UTC) -> exclusive overnight end -> CLOSED
    const overnightClosed = evaluateOpeningStatus({
      now: new Date('2026-10-09T20:30:00Z'),
      timezone: 'Asia/Kolkata',
      entityStatus: CATALOG_STATUSES.ACTIVE,
      mallStatus: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'INHERIT',
      mallWeeklyHours,
    });
    assert.equal(overnightClosed.status, 'CLOSED');

    // Outlet Sunday override closes despite mall Sunday hours
    const sunOverride = evaluateOpeningStatus({
      now: new Date('2026-10-11T07:00:00Z'), // 12:30 IST Sun
      timezone: 'Asia/Kolkata',
      entityStatus: CATALOG_STATUSES.ACTIVE,
      mallStatus: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'OVERRIDE',
      outletWeeklyHours: outletOverrideSun,
      mallWeeklyHours,
    });
    assert.equal(sunOverride.status, 'CLOSED');
    assert.equal(sunOverride.source, 'OUTLET_OVERRIDE');

    // Dated outlet exception overrides mall closed dated exception on Friday 2026-10-02 13:00 IST
    const holidayOutletOpen = evaluateOpeningStatus({
      now: new Date('2026-10-02T07:30:00Z'),
      timezone: 'Asia/Kolkata',
      entityStatus: CATALOG_STATUSES.ACTIVE,
      mallStatus: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'INHERIT',
      outletExceptions,
      mallExceptions,
      mallWeeklyHours,
    });
    assert.equal(holidayOutletOpen.status, 'OPEN');
    assert.equal(holidayOutletOpen.source, 'OUTLET_EXCEPTION');
    assert.equal(holidayOutletOpen.reason, 'Special holiday pop-up');

    // Mall dated exception closes inheriting outlet
    const holidayMallClosed = evaluateOpeningStatus({
      now: new Date('2026-10-02T07:30:00Z'),
      timezone: 'Asia/Kolkata',
      entityStatus: CATALOG_STATUSES.ACTIVE,
      mallStatus: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'INHERIT',
      mallExceptions,
      mallWeeklyHours,
    });
    assert.equal(holidayMallClosed.status, 'CLOSED');
    assert.equal(holidayMallClosed.source, 'MALL_EXCEPTION');

    // Missing schedules yield UNKNOWN ("Hours unavailable")
    const unknownStatus = evaluateOpeningStatus({
      now: new Date('2026-10-05T07:30:00Z'),
      timezone: 'Asia/Kolkata',
      entityStatus: CATALOG_STATUSES.ACTIVE,
      mallStatus: CATALOG_STATUSES.ACTIVE,
    });
    assert.equal(unknownStatus.status, 'UNKNOWN');
    assert.equal(unknownStatus.isOpen, null);
    assert.equal(unknownStatus.label, 'Hours unavailable');

    // Closure status always outranks open schedule
    const tempClosed = evaluateOpeningStatus({
      now: new Date('2026-10-05T07:30:00Z'),
      timezone: 'Asia/Kolkata',
      entityStatus: CATALOG_STATUSES.TEMPORARILY_CLOSED,
      mallStatus: CATALOG_STATUSES.ACTIVE,
      closureReason: 'Renovation',
      hoursMode: 'INHERIT',
      mallWeeklyHours,
    });
    assert.equal(tempClosed.status, 'TEMPORARILY_CLOSED');
    assert.equal(tempClosed.source, 'CLOSURE_STATUS');
    assert.equal(tempClosed.reason, 'Renovation');
  });

  it('supports listMalls/listShops openNow filtering and E2E-A19 clearing outlet override restores mall inheritance', async (t) => {
    const gurgaon = new CityModel({
      name: 'Gurugram',
      cityCode: 101,
      state: 'Haryana',
      countryCode: 'IN',
      timezone: 'Asia/Kolkata',
      isActive: true,
    });
    await gurgaon.validate();
    const cities = [gurgaon];

    const openMall = new MallModel({
      name: 'Ambience Mall',
      cityId: gurgaon._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'NH 48 destination',
      floors: [
        { code: 'G', name: 'Ground', order: 0 },
        { code: 'L1', name: 'First', order: 1 },
      ],
      address: 'NH 48',
      mallImg: 'assets/images/m2.jpg',
      status: CATALOG_STATUSES.ACTIVE,
      openingHours: [
        { day: 'MON', intervals: [{ open: '10:00', close: '22:00' }] },
        { day: 'SUN', intervals: [{ open: '11:00', close: '22:00' }] },
      ],
    });
    const closedMall = new MallModel({
      name: 'Night Maintenance Mall',
      cityId: gurgaon._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'Temp closed mall',
      noOffloor: 2,
      address: 'MG Road',
      mallImg: 'assets/images/m1.jpg',
      status: CATALOG_STATUSES.TEMPORARILY_CLOSED,
      closureReason: 'Deep cleaning',
      openingHours: [{ day: 'MON', intervals: [{ open: '10:00', close: '22:00' }] }],
    });
    const unknownHoursMall = new MallModel({
      name: 'Mystery Hours Plaza',
      cityId: gurgaon._id,
      city: 'Gurugram',
      cityCode: 101,
      description: 'No hours seeded',
      noOffloor: 2,
      address: 'Golf Course Rd',
      mallImg: 'assets/images/m1.jpg',
      status: CATALOG_STATUSES.ACTIVE,
    });
    const malls: MallDocument[] = [openMall, closedMall, unknownHoursMall];
    await Promise.all(malls.map((m) => m.validate()));

    const inheritingShop = new ShopModel({
      name: 'Nike',
      city: 'Gurugram',
      mallName: 'Ambience Mall',
      mallId: openMall._id,
      shopNumber: 'G-01',
      floorNo: 'G',
      floorCodes: ['G'],
      description: 'Apparel',
      shopType: 'Apparel',
      shopImg: 'assets/images/m1.jpg',
      status: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'INHERIT',
    });
    const overrideSundayClosedShop = new ShopModel({
      name: 'Boutique Bank',
      city: 'Gurugram',
      mallName: 'Ambience Mall',
      mallId: openMall._id,
      shopNumber: 'L1-02',
      floorNo: 'L1',
      floorCodes: ['L1'],
      description: 'Services',
      shopType: 'Services',
      shopImg: 'assets/images/m1.jpg',
      status: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'OVERRIDE',
      openingHours: [{ day: 'SUN', isClosed: true, intervals: [] }],
    });
    const unknownShop = new ShopModel({
      name: 'Unknown Kiosk',
      city: 'Gurugram',
      mallName: 'Mystery Hours Plaza',
      mallId: unknownHoursMall._id,
      shopNumber: 'G-09',
      floorNo: 'G',
      description: 'Kiosk',
      shopType: 'General',
      shopImg: 'assets/images/m1.jpg',
      status: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'INHERIT',
    });
    const shops: ShopDocument[] = [inheritingShop, overrideSundayClosedShop, unknownShop];
    await Promise.all(shops.map((s) => s.validate()));

    const origCityFind = CityModel.find;
    const origCityFindOne = CityModel.findOne;
    const origCityFindById = CityModel.findById;
    const origMallFind = MallModel.find;
    const origMallFindOne = MallModel.findOne;
    const origMallFindById = MallModel.findById;
    const origShopFind = ShopModel.find;
    const origShopFindOne = ShopModel.findOne;
    const origShopFindById = ShopModel.findById;
    const origShopCount = ShopModel.countDocuments;
    const origShopSave = ShopModel.prototype.save;
    const origBrandFindById = BrandModel.findById;

    t.after(() => {
      CityModel.find = origCityFind;
      CityModel.findOne = origCityFindOne;
      CityModel.findById = origCityFindById;
      MallModel.find = origMallFind;
      MallModel.findOne = origMallFindOne;
      MallModel.findById = origMallFindById;
      ShopModel.find = origShopFind;
      ShopModel.findOne = origShopFindOne;
      ShopModel.findById = origShopFindById;
      ShopModel.countDocuments = origShopCount;
      ShopModel.prototype.save = origShopSave;
      BrandModel.findById = origBrandFindById;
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
        if (expected instanceof Types.ObjectId) {
          if (!(actual instanceof Types.ObjectId) || !expected.equals(actual)) return false;
        } else if (expected instanceof RegExp) {
          if (typeof actual !== 'string' || !expected.test(actual)) return false;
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

    (ShopModel as unknown as Record<string, unknown>).find = (f: Record<string, unknown>) =>
      wrapQuery(shops.filter((s) => matches(s as unknown as Record<string, unknown>, f)));
    (ShopModel as unknown as Record<string, unknown>).findOne = (f: Record<string, unknown>) =>
      wrapOne(shops.find((s) => matches(s as unknown as Record<string, unknown>, f)) ?? null);
    (ShopModel as unknown as Record<string, unknown>).findById = (id: unknown) =>
      wrapOne(shops.find((s) => String(s._id) === String(id)) ?? null);
    (ShopModel as unknown as Record<string, unknown>).countDocuments = async (f: Record<string, unknown>) =>
      shops.filter((s) => matches(s as unknown as Record<string, unknown>, f)).length;
    ShopModel.prototype.save = async function () {
      return this;
    };
    (BrandModel as unknown as Record<string, unknown>).findById = () => wrapOne(null);

    // Joi validators accept openNow & at query parameters
    assert.equal(
      listMallsSchema.validate({ query: { openNow: 'true', at: '2026-10-11T07:00:00Z' } }).error,
      undefined,
    );
    assert.equal(
      listShopsSchema.validate({ query: { openNow: true, at: '2026-10-11T07:00:00Z' } }).error,
      undefined,
    );

    // Sunday 12:30 IST (07:00 UTC): only Ambience Mall is OPEN; Temp Closed and Unknown Hours malls excluded
    const openMallsNow = await listMalls({ openNow: true, at: '2026-10-11T07:00:00Z' });
    assert.deepEqual(
      openMallsNow.map((m) => m.name),
      ['Ambience Mall'],
    );
    assert.equal(openMallsNow[0].openingStatus?.status, 'OPEN');

    const overview = await getMallOverview(String(openMall._id), { at: '2026-10-11T07:00:00Z' });
    assert.equal(overview.openingStatus?.status, 'OPEN');

    // Sunday 12:30 IST (07:00 UTC): only Nike is OPEN; Boutique Bank (Sunday override closed) and Unknown Kiosk excluded
    const openShopsNow = await listShops({ openNow: true, at: '2026-10-11T07:00:00Z' });
    assert.deepEqual(
      openShopsNow.map((s) => s.name),
      ['Nike'],
    );
    assert.equal(openShopsNow[0].openingStatus?.source, 'MALL_SCHEDULE');

    // E2E-A19: Clear Boutique Bank's Sunday override -> restores mall schedule inheritance
    await updateShopRecord(String(overrideSundayClosedShop._id), {
      hoursMode: 'INHERIT',
      openingHours: [],
    });

    const shopDetailAfterClear = await getShopDetail(String(overrideSundayClosedShop._id), {
      at: '2026-10-11T07:00:00Z',
    });
    assert.equal(shopDetailAfterClear.shop.hoursMode, 'INHERIT');
    assert.equal(shopDetailAfterClear.shop.openingStatus?.status, 'OPEN');
    assert.equal(shopDetailAfterClear.shop.openingStatus?.source, 'MALL_SCHEDULE');

    const openShopsAfterClear = await listShops({ openNow: true, at: '2026-10-11T07:00:00Z' });
    assert.deepEqual(
      openShopsAfterClear.map((s) => s.name).sort(),
      ['Boutique Bank', 'Nike'],
    );

    // MC-031 / E2E-A21: Temporary closure hides from openNow while keeping hours intact on reopen
    await updateShopRecord(String(overrideSundayClosedShop._id), {
      hoursMode: 'OVERRIDE',
      openingHours: [{ day: 'SUN', intervals: [{ open: '09:00', close: '21:00' }] }],
      status: CATALOG_STATUSES.TEMPORARILY_CLOSED,
      closureReason: 'Renovation',
      reopenAt: '2026-12-30T00:00:00.000Z',
    });
    const closedDetail = await getShopDetail(String(overrideSundayClosedShop._id), {
      at: '2026-10-11T07:00:00Z',
    });
    assert.equal(closedDetail.shop.openingStatus?.status, 'TEMPORARILY_CLOSED');
    assert.equal(closedDetail.shop.closureReason, 'Renovation');

    await updateShopRecord(String(overrideSundayClosedShop._id), {
      status: CATALOG_STATUSES.ACTIVE,
      closureReason: null,
      reopenAt: null,
    });
    const reopenedDetail = await getShopDetail(String(overrideSundayClosedShop._id), {
      at: '2026-10-11T07:00:00Z',
    });
    assert.equal(reopenedDetail.shop.status, CATALOG_STATUSES.ACTIVE);
    assert.equal(reopenedDetail.shop.closureReason, undefined);
    assert.equal(reopenedDetail.shop.hoursMode, 'OVERRIDE');
    assert.equal(reopenedDetail.shop.openingHours?.[0]?.intervals[0]?.open, '09:00');
    assert.equal(reopenedDetail.shop.openingStatus?.status, 'OPEN');
  });

  it('preserves Joi-coerced Date query parameters for ?at= evaluation across validators', () => {
    const validatedShops = listShopsSchema.validate({
      query: { at: '2026-10-05T04:30:00Z' },
    });
    assert.ifError(validatedShops.error);
    const coercedShopAt = validatedShops.value?.query?.at;
    assert.ok(coercedShopAt instanceof Date);

    const parsedShopAt = parseDateQueryParam(coercedShopAt);
    assert.ok(parsedShopAt instanceof Date);
    assert.equal(parsedShopAt.toISOString(), '2026-10-05T04:30:00.000Z');

    const statusAtOpenBoundary = evaluateOpeningStatus({
      now: parsedShopAt,
      timezone: 'Asia/Kolkata',
      entityStatus: CATALOG_STATUSES.ACTIVE,
      mallStatus: CATALOG_STATUSES.ACTIVE,
      hoursMode: 'INHERIT',
      mallWeeklyHours: [{ day: 'MON', intervals: [{ open: '10:00', close: '22:00' }] }],
    });
    assert.equal(statusAtOpenBoundary.status, 'OPEN');

    const validatedOverview = getMallOverviewSchema.validate({
      params: { mallId: 'ambience-mall' },
      query: { at: '2026-10-05T04:30:00Z' },
    });
    assert.ifError(validatedOverview.error);
    const parsedOverviewAt = parseDateQueryParam(validatedOverview.value?.query?.at);
    assert.ok(parsedOverviewAt instanceof Date);

    assert.equal(parseDateQueryParam('2026-10-05T04:30:00Z'), '2026-10-05T04:30:00Z');
    assert.equal(parseDateQueryParam(new Date('invalid')), undefined);
    assert.equal(parseDateQueryParam(undefined), undefined);
    assert.equal(parseDateQueryParam(12345), undefined);
  });
});
