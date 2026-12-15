import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import {
  BrandDTO,
  buildSeedCategoryList,
  CATALOG_STATUSES,
  CityDTO,
  MallDTO,
  parseShoppingIntent,
  rankMallsForIntent,
  ShopDTO,
} from '@mallcity/shared';
import { BrandModel } from '../src/models/brand.model';
import { CategoryModel } from '../src/models/category.model';
import { CityModel } from '../src/models/city.model';
import { MallModel } from '../src/models/mall.model';
import { ShopModel } from '../src/models/shop.model';
import { executeShoppingIntentSearch } from '../src/services/search.service';
import { intentSearchSchema } from '../src/validators/search.validator';

describe('MC-059 Shopping Intent Parsing, Ranking, Coverage Separation & City Isolation (P21)', () => {
  it('validates /search query schema and rejects unknown parameters', () => {
    const valid = intentSearchSchema.validate({
      query: { q: 'sports shoes in Bangalore', city: 'bengaluru', page: 1, limit: 20 },
    });
    assert.equal(valid.error, undefined);

    const invalid = intentSearchSchema.validate({
      query: { q: 'shoes', limit: 500 },
    });
    assert.ok(invalid.error);
  });

  it('parses natural-language shopping questions and enforces P21 Bengaluru ranking rehearsal', () => {
    const cities: CityDTO[] = [
      {
        id: 'city-ggn',
        name: 'Gurugram',
        slug: 'gurugram',
        aliases: ['Gurgaon', 'Gurugram'],
        cityCode: 101,
        state: 'Haryana',
        countryCode: 'IN',
        isActive: true,
      },
      {
        id: 'city-blr',
        name: 'Bengaluru',
        slug: 'bengaluru',
        aliases: ['Bangalore', 'Bengaluru'],
        cityCode: 102,
        state: 'Karnataka',
        countryCode: 'IN',
        isActive: true,
      },
    ];
    const categories = buildSeedCategoryList();
    const brands: BrandDTO[] = [
      { id: 'brand-nike', name: 'Nike', slug: 'nike', isActive: true },
      { id: 'brand-adidas', name: 'Adidas', slug: 'adidas', isActive: true },
      { id: 'brand-puma', name: 'Puma', slug: 'puma', isActive: true },
      { id: 'brand-zara', name: 'Zara', slug: 'zara', isActive: true },
    ];

    const parsedShoes = parseShoppingIntent({
      query: 'I want to buy sports shoes in Bangalore. Which mall should I visit?',
      cities,
      categories,
      brands,
    });
    assert.equal(parsedShoes.cityQuery, 'bangalore');
    assert.deepEqual(parsedShoes.matchedCategorySlugs, ['sports-shoes']);
    assert.deepEqual(parsedShoes.audiences, []);

    const parsedKids = parseShoppingIntent({
      query: "Where can I buy children's shoes?",
      cities,
      categories,
      brands,
    });
    assert.deepEqual(parsedKids.matchedCategorySlugs, ['footwear']);
    assert.deepEqual(parsedKids.audiences, ['KIDS']);

    const parsedMultiBrand = parseShoppingIntent({
      query: 'Which malls have Nike, Adidas and Puma?',
      cities,
      categories,
      brands,
    });
    assert.deepEqual(parsedMultiBrand.matchedBrandSlugs.sort(), ['adidas', 'nike', 'puma']);

    // Build deterministic P21 rehearsal fixture: 15, 12, 8 verified sports-shoe stores, 1 verified zero, 1 incomplete zero in Bengaluru
    const blrMalls: MallDTO[] = [
      {
        id: 'mall-incomplete',
        name: 'Alpha Incomplete Plaza',
        slug: 'alpha-incomplete',
        cityId: 'city-blr',
        city: 'Bengaluru',
        cityCode: 102,
        description: 'Partial coverage mall',
        address: 'Indiranagar, Bengaluru',
        mallImg: 'assets/images/m1.jpg',
        noOffloor: 3,
        coverage: 'partial',
        status: CATALOG_STATUSES.ACTIVE,
      },
      {
        id: 'mall-zero-verified',
        name: 'Beta Zero Verified Mall',
        slug: 'beta-zero-verified',
        cityId: 'city-blr',
        city: 'Bengaluru',
        cityCode: 102,
        description: 'Verified mall without sports shoes',
        address: 'Whitefield, Bengaluru',
        mallImg: 'assets/images/m2.jpg',
        noOffloor: 3,
        coverage: 'verified',
        status: CATALOG_STATUSES.ACTIVE,
      },
      {
        id: 'mall-orion',
        name: 'Orion Mall',
        slug: 'orion-mall',
        cityId: 'city-blr',
        city: 'Bengaluru',
        cityCode: 102,
        description: '15 outlets',
        address: 'Rajajinagar, Bengaluru',
        mallImg: 'assets/images/m2.jpg',
        noOffloor: 5,
        coverage: 'verified',
        status: CATALOG_STATUSES.ACTIVE,
      },
      {
        id: 'mall-phoenix',
        name: 'Phoenix Marketcity',
        slug: 'phoenix-marketcity',
        cityId: 'city-blr',
        city: 'Bengaluru',
        cityCode: 102,
        description: '12 outlets',
        address: 'Mahadevapura, Bengaluru',
        mallImg: 'assets/images/m3.jpg',
        noOffloor: 4,
        coverage: 'verified',
        status: CATALOG_STATUSES.ACTIVE,
      },
      {
        id: 'mall-nexus',
        name: 'Nexus Koramangala',
        slug: 'nexus-koramangala',
        cityId: 'city-blr',
        city: 'Bengaluru',
        cityCode: 102,
        description: '8 outlets',
        address: 'Koramangala, Bengaluru',
        mallImg: 'assets/images/m4.jpg',
        noOffloor: 4,
        coverage: 'verified',
        status: CATALOG_STATUSES.ACTIVE,
      },
    ];

    const makeSportsShoeShops = (mallId: string, mallName: string, count: number): ShopDTO[] =>
      Array.from({ length: count }, (_, idx) => ({
        id: `${mallId}-shoe-${idx + 1}`,
        name: `Shoe Brand ${idx + 1}`,
        city: 'Bengaluru',
        mallId,
        mallName,
        floorNo: 'L1',
        floorCodes: idx === 0 ? ['G', 'L1'] : ['L1'], // multi-floor still counted once
        description: 'Sports shoes store',
        shopType: 'Sports shoes',
        offerings: [
          {
            categoryId: 'cat-sports-shoes',
            categorySlug: 'sports-shoes',
            categoryName: 'Sports shoes',
            audiences: ['MEN', 'WOMEN', idx % 2 === 0 ? 'KIDS' : 'MEN'],
          },
        ],
        shopImg: 'assets/images/m1.jpg',
        status: CATALOG_STATUSES.ACTIVE,
      }));

    const blrShops: ShopDTO[] = [
      ...makeSportsShoeShops('mall-orion', 'Orion Mall', 15),
      ...makeSportsShoeShops('mall-phoenix', 'Phoenix Marketcity', 12),
      ...makeSportsShoeShops('mall-nexus', 'Nexus Koramangala', 8),
      // Archived shop in Beta mall must NOT match
      {
        id: 'beta-archived',
        name: 'Archived Shoes',
        city: 'Bengaluru',
        mallId: 'mall-zero-verified',
        mallName: 'Beta Zero Verified Mall',
        floorNo: 'G',
        floorCodes: ['G'],
        description: 'Archived',
        shopType: 'Sports shoes',
        offerings: [{ categoryId: 'cat-sports-shoes', categorySlug: 'sports-shoes', audiences: ['MEN'] }],
        shopImg: 'assets/images/m1.jpg',
        status: CATALOG_STATUSES.ARCHIVED,
      },
    ];

    const ranked = rankMallsForIntent({
      malls: blrMalls,
      shops: blrShops,
      categories,
      brands,
      parsedIntent: parsedShoes,
    });

    assert.equal(ranked.length, 5);
    assert.deepEqual(
      ranked.map((r) => [r.mall.name, r.matchingCount, r.matchState]),
      [
        ['Orion Mall', 15, 'MATCH'],
        ['Phoenix Marketcity', 12, 'MATCH'],
        ['Nexus Koramangala', 8, 'MATCH'],
        ['Beta Zero Verified Mall', 0, 'VERIFIED_ZERO'],
        ['Alpha Incomplete Plaza', 0, 'UNVERIFIED_ZERO'],
      ],
    );
  });

  it('executes executeShoppingIntentSearch with city alias isolation and empty unavailable city', async (t) => {
    const gurgaonId = new Types.ObjectId();
    const blrId = new Types.ObjectId();
    const mallGgnId = new Types.ObjectId();
    const mallBlrId = new Types.ObjectId();
    const catSportsShoesId = new Types.ObjectId();

    const fakeCities = [
      new CityModel({
        _id: gurgaonId,
        name: 'Gurugram',
        aliases: ['Gurgaon', 'Gurugram'],
        slug: 'gurugram',
        cityCode: 101,
        state: 'Haryana',
        countryCode: 'IN',
        isActive: true,
      }),
      new CityModel({
        _id: blrId,
        name: 'Bengaluru',
        aliases: ['Bangalore', 'Bengaluru'],
        slug: 'bengaluru',
        cityCode: 102,
        state: 'Karnataka',
        countryCode: 'IN',
        isActive: true,
      }),
    ];
    const fakeCategories = [
      new CategoryModel({
        _id: catSportsShoesId,
        name: 'Sports shoes',
        slug: 'sports-shoes',
        aliases: ['Sneakers'],
        isActive: true,
      }),
    ];
    const fakeBrands = [new BrandModel({ _id: new Types.ObjectId(), name: 'Nike', slug: 'nike', isActive: true })];
    const fakeMalls = [
      new MallModel({
        _id: mallGgnId,
        name: 'Ambience Mall',
        cityId: gurgaonId,
        city: 'Gurugram',
        cityCode: 101,
        description: 'NH 48 mall',
        noOffloor: 5,
        address: 'NH 48',
        mallImg: 'assets/images/m2.jpg',
        coverage: 'verified',
        status: CATALOG_STATUSES.ACTIVE,
      }),
      new MallModel({
        _id: mallBlrId,
        name: 'Orion Mall',
        cityId: blrId,
        city: 'Bengaluru',
        cityCode: 102,
        description: 'Rajajinagar mall',
        noOffloor: 5,
        address: 'Rajajinagar',
        mallImg: 'assets/images/m3.jpg',
        coverage: 'verified',
        status: CATALOG_STATUSES.ACTIVE,
      }),
    ];
    const fakeShops = [
      new ShopModel({
        _id: new Types.ObjectId(),
        name: 'Nike',
        city: 'Gurugram',
        mallId: mallGgnId,
        mallName: 'Ambience Mall',
        floorNo: 'L1',
        floorCodes: ['L1'],
        description: 'Gurgaon Nike',
        shopType: 'Sports shoes',
        offerings: [{ categoryId: catSportsShoesId, categorySlug: 'sports-shoes', audiences: ['MEN'] }],
        shopImg: 'assets/images/m1.jpg',
        status: CATALOG_STATUSES.ACTIVE,
      }),
      new ShopModel({
        _id: new Types.ObjectId(),
        name: 'Adidas',
        city: 'Bengaluru',
        mallId: mallBlrId,
        mallName: 'Orion Mall',
        floorNo: 'L2',
        floorCodes: ['L2'],
        description: 'Bengaluru Adidas',
        shopType: 'Sports shoes',
        offerings: [{ categoryId: catSportsShoesId, categorySlug: 'sports-shoes', audiences: ['MEN'] }],
        shopImg: 'assets/images/m2.jpg',
        status: CATALOG_STATUSES.ACTIVE,
      }),
    ];

    const origCityFind = CityModel.find;
    const origCatFind = CategoryModel.find;
    const origBrandFind = BrandModel.find;
    const origMallFind = MallModel.find;
    const origShopFind = ShopModel.find;

    t.after(() => {
      CityModel.find = origCityFind;
      CategoryModel.find = origCatFind;
      BrandModel.find = origBrandFind;
      MallModel.find = origMallFind;
      ShopModel.find = origShopFind;
    });

    const wrap = <T>(items: T[]) => ({
      sort: () => Promise.resolve(items),
    });

    CityModel.find = (() => wrap(fakeCities)) as unknown as typeof CityModel.find;
    CategoryModel.find = (() => wrap(fakeCategories)) as unknown as typeof CategoryModel.find;
    BrandModel.find = (() => wrap(fakeBrands)) as unknown as typeof BrandModel.find;
    MallModel.find = ((filter: Record<string, unknown>) => {
      const cityFilter = filter.cityId as { $in?: unknown[] } | undefined;
      const inVals = (cityFilter?.$in ?? []).map(String);
      return wrap(fakeMalls.filter((m) => inVals.includes(String(m.cityId))));
    }) as unknown as typeof MallModel.find;
    ShopModel.find = ((filter: Record<string, unknown>) => {
      const mallFilter = filter.mallId as { $in?: unknown[] } | undefined;
      const inVals = (mallFilter?.$in ?? []).map(String);
      return wrap(fakeShops.filter((s) => inVals.includes(String(s.mallId))));
    }) as unknown as typeof ShopModel.find;

    // Searching Bangalore returns ONLY Orion Mall (Bengaluru) and ZERO Gurgaon leakage
    const blrRes = await executeShoppingIntentSearch({ q: 'sports shoes in Bangalore' });
    assert.equal(blrRes.city?.name, 'Bengaluru');
    assert.equal(blrRes.rankedMalls.length, 1);
    assert.equal(blrRes.rankedMalls[0].mall.name, 'Orion Mall');
    assert.equal(blrRes.rankedMalls[0].matchingShops[0].name, 'Adidas');

    // Requesting uncovered city returns honest unavailable state without inventing malls
    const missingRes = await executeShoppingIntentSearch({
      q: 'sports shoes in Pune',
      city: 'Pune',
    });
    assert.equal(missingRes.unavailableCity, 'Pune');
    assert.equal(missingRes.rankedMalls.length, 0);
    assert.equal(missingRes.totalMatchedMalls, 0);
  });
});
