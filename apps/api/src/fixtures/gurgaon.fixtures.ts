import { Types } from 'mongoose';
import {
  AudienceCode,
  CATALOG_STATUSES,
  CatalogCoverage,
  CatalogStatus,
  CatalogVerificationDTO,
  DatedExceptionDTO,
  HoursMode,
  MallFloorDTO,
  WeekdayScheduleDTO,
} from '@mallcity/shared';
import { BrandModel } from '../models/brand.model';
import { CategoryDocument, CategoryModel } from '../models/category.model';
import { CityModel } from '../models/city.model';
import { MallDocument, MallModel } from '../models/mall.model';
import { ShopDocument, ShopModel } from '../models/shop.model';
import { seedDefaultCategories } from '../services/category.service';

export interface FixtureSeedOptions {
  /** Removes all catalog records before seeding (use only against isolated disposable DBs). */
  reset?: boolean;
  /** Allows --reset in production mode (unsafe on live data; intended for isolated CI containers only). */
  force?: boolean;
  /** Reference clock used when computing verifiedAt timestamps for fresh vs stale fixture rows. */
  referenceDate?: Date;
}

export interface FixtureSeedSummary {
  categoriesTouched: number;
  citiesUpserted: number;
  brandsUpserted: number;
  mallsUpserted: number;
  shopsUpserted: number;
  cityIds: Record<string, string>;
  mallIds: Record<string, string>;
}

interface CityFixtureSpec {
  key: string;
  name: string;
  displayName: string;
  slug: string;
  aliases: string[];
  cityCode: number;
  state: string;
  countryCode: string;
  timezone: string;
  center?: [number, number];
  isActive: boolean;
}

interface BrandFixtureSpec {
  key: string;
  name: string;
  slug: string;
  aliases?: string[];
  description: string;
  website?: string;
  logo?: string;
  defaultCategorySlugs: string[];
}

interface MallFixtureSpec {
  key: string;
  cityKey: string;
  name: string;
  slug: string;
  description: string;
  street: string;
  locality: string;
  postalCode: string;
  coordinates?: [number, number];
  mallImg: string;
  phone?: string;
  website?: string;
  floors: MallFloorDTO[];
  status: CatalogStatus;
  previousStatus?: CatalogStatus;
  closureReason?: string;
  coverage: CatalogCoverage;
  verified?: boolean;
  staleVerification?: boolean;
  openingHours?: WeekdayScheduleDTO[];
  exceptions?: DatedExceptionDTO[];
}

interface ShopFixtureSpec {
  mallKey: string;
  brandKey?: string;
  externalKey: string;
  name: string;
  slug: string;
  shopNumber: string;
  floorCodes: string[];
  zone?: string;
  description: string;
  shopType: string;
  cuisineIds?: string[];
  shopImg: string;
  contactNumber?: string;
  email?: string;
  website?: string;
  offerings: Array<{ categorySlug: string; audiences: AudienceCode[] }>;
  status?: CatalogStatus;
  previousStatus?: CatalogStatus;
  closureReason?: string;
  hoursMode?: HoursMode;
  openingHours?: WeekdayScheduleDTO[];
  exceptions?: DatedExceptionDTO[];
  verified?: boolean;
  staleVerification?: boolean;
}

const WEEKDAY_MALL_HOURS: WeekdayScheduleDTO[] = [
  { day: 'MON', intervals: [{ open: '10:00', close: '21:30' }] },
  { day: 'TUE', intervals: [{ open: '10:00', close: '21:30' }] },
  { day: 'WED', intervals: [{ open: '10:00', close: '21:30' }] },
  { day: 'THU', intervals: [{ open: '10:00', close: '21:30' }] },
  { day: 'FRI', intervals: [{ open: '10:00', close: '22:00' }] },
  { day: 'SAT', intervals: [{ open: '10:00', close: '22:00' }] },
  { day: 'SUN', intervals: [{ open: '11:00', close: '22:00' }] },
];

const CITY_FIXTURES: readonly CityFixtureSpec[] = [
  {
    key: 'gurugram',
    name: 'Gurugram',
    displayName: 'Gurugram (Gurgaon)',
    slug: 'gurugram',
    aliases: ['Gurgaon', 'Gurugram', 'DLF Cyber City'],
    cityCode: 101,
    state: 'Haryana',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    center: [77.0266, 28.4595],
    isActive: true,
  },
  {
    key: 'bengaluru',
    name: 'Bengaluru',
    displayName: 'Bengaluru (Bangalore)',
    slug: 'bengaluru',
    aliases: ['Bangalore', 'Bengaluru'],
    cityCode: 102,
    state: 'Karnataka',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    center: [77.5946, 12.9716],
    isActive: true,
  },
  {
    key: 'noida',
    name: 'Noida',
    displayName: 'Noida',
    slug: 'noida',
    aliases: ['Noida', 'Gautam Buddha Nagar'],
    cityCode: 103,
    state: 'Uttar Pradesh',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    center: [77.391, 28.5355],
    isActive: true,
  },
  {
    key: 'inactive-city',
    name: 'Paused Pilot City',
    displayName: 'Paused Pilot City',
    slug: 'paused-pilot-city',
    aliases: ['Paused Pilot City'],
    cityCode: 199,
    state: 'Haryana',
    countryCode: 'IN',
    timezone: 'Asia/Kolkata',
    isActive: false,
  },
];

const BRAND_FIXTURES: readonly BrandFixtureSpec[] = [
  {
    key: 'nike',
    name: 'Nike',
    slug: 'nike',
    aliases: ['Nike India'],
    description: 'Athletic footwear, sports apparel, and training gear.',
    website: 'https://www.nike.com',
    logo: 'assets/images/b2.jpg',
    defaultCategorySlugs: ['sports-shoes', 'sportswear'],
  },
  {
    key: 'adidas',
    name: 'Adidas',
    slug: 'adidas',
    aliases: ['Adidas Originals'],
    description: 'Performance footwear and sportswear.',
    website: 'https://www.adidas.co.in',
    logo: 'assets/images/b2.jpg',
    defaultCategorySlugs: ['sports-shoes', 'sportswear'],
  },
  {
    key: 'bata',
    name: 'Bata',
    slug: 'bata',
    description: 'Family footwear and everyday accessories.',
    logo: 'assets/images/b2.jpg',
    defaultCategorySlugs: ['footwear', 'accessories'],
  },
  {
    key: 'zara',
    name: 'Zara',
    slug: 'zara',
    aliases: ['ZARA'],
    description: 'Contemporary clothing, footwear, and accessories.',
    logo: 'assets/images/b2.jpg',
    defaultCategorySlugs: ['clothing', 'footwear', 'accessories'],
  },
  {
    key: 'croma',
    name: 'Croma',
    slug: 'croma',
    aliases: ['Tata Croma'],
    description: 'Consumer electronics, appliances, and personal gadgets.',
    logo: 'assets/images/b2.jpg',
    defaultCategorySlugs: ['electronics', 'mobiles', 'laptops'],
  },
  {
    key: 'kfc',
    name: 'KFC',
    slug: 'kfc',
    aliases: ['Kentucky Fried Chicken'],
    description: 'Quick-service restaurant and fried chicken meals.',
    logo: 'assets/images/b2.jpg',
    defaultCategorySlugs: ['food-and-beverages', 'fast-food'],
  },
  {
    key: 'hamleys',
    name: 'Hamleys',
    slug: 'hamleys',
    description: 'Toys, board games, and children entertainment.',
    logo: 'assets/images/b2.jpg',
    defaultCategorySlugs: ['toys'],
  },
  {
    key: 'levis',
    name: "Levi's",
    slug: 'levis',
    aliases: ['Levis', 'Levi Strauss'],
    description: 'Denim apparel and casual accessories.',
    logo: 'assets/images/b2.jpg',
    defaultCategorySlugs: ['clothing', 'accessories'],
  },
  {
    key: 'starbucks',
    name: 'Starbucks',
    slug: 'starbucks',
    description: 'Specialty coffeehouse and bakery cafe.',
    logo: 'assets/images/b2.jpg',
    defaultCategorySlugs: ['cafe'],
  },
];

const MALL_FIXTURES: readonly MallFixtureSpec[] = [
  {
    key: 'ambience-gurgaon',
    cityKey: 'gurugram',
    name: 'Ambience Mall',
    slug: 'ambience-mall',
    description: 'Large destination shopping center on NH 48 with fashion, footwear, dining, and rooftop venues.',
    street: 'NH 48, Ambience Island',
    locality: 'DLF Phase 3, Sector 24',
    postalCode: '122002',
    coordinates: [77.0972, 28.5048],
    mallImg: 'assets/images/m2.jpg',
    phone: '0124-4737000',
    website: 'https://ambiencemalls.com',
    floors: [
      { code: 'LG', name: 'Lower Ground', order: -1 },
      { code: 'G', name: 'Ground Floor', order: 0 },
      { code: 'L1', name: 'First Floor', order: 1 },
      { code: 'L2', name: 'Second Floor', order: 2 },
      { code: 'L3', name: 'Third Floor', order: 3 },
      { code: 'L11', name: 'Sky Level', order: 11 },
    ],
    status: CATALOG_STATUSES.ACTIVE,
    coverage: 'verified',
    verified: true,
    openingHours: WEEKDAY_MALL_HOURS,
    exceptions: [{ date: '2026-10-02', isClosed: true, reason: 'National holiday fixture' }],
  },
  {
    key: 'mgf-metropolitan',
    cityKey: 'gurugram',
    name: 'MGF Metropolitan',
    slug: 'mgf-metropolitan',
    description: 'Three-floor MG Road shopping destination with cinema and apparel outlets.',
    street: 'MG Road, Heritage City',
    locality: 'Sector 25',
    postalCode: '122002',
    coordinates: [77.0799, 28.4806],
    mallImg: 'assets/images/m3.jpg',
    phone: '0124-4012000',
    floors: [
      { code: 'G', name: 'Ground Floor', order: 0 },
      { code: 'L1', name: 'First Floor', order: 1 },
      { code: 'L2', name: 'Second Floor', order: 2 },
    ],
    status: CATALOG_STATUSES.ACTIVE,
    coverage: 'partial',
    verified: true,
    staleVerification: true,
    openingHours: WEEKDAY_MALL_HOURS,
  },
  {
    key: 'ardee-mall',
    cityKey: 'gurugram',
    name: 'Ardee Mall',
    slug: 'ardee-mall',
    description: 'Neighborhood retail center with unscheduled hours for unknown-coverage testing.',
    street: 'Ardee City Road',
    locality: 'Sector 52',
    postalCode: '122011',
    coordinates: [77.0772, 28.4316],
    mallImg: 'assets/images/m4.jpg',
    floors: [
      { code: 'B1', name: 'Basement 1', order: -1 },
      { code: 'G', name: 'Ground Floor', order: 0 },
      { code: 'L1', name: 'First Floor', order: 1 },
      { code: 'L2', name: 'Second Floor', order: 2 },
    ],
    status: CATALOG_STATUSES.ACTIVE,
    coverage: 'unknown',
    verified: false,
  },
  {
    key: 'draft-gurugram-mall',
    cityKey: 'gurugram',
    name: 'Draft Heritage Plaza',
    slug: 'draft-heritage-plaza',
    description: 'Unpublished draft mall fixture hidden from public discovery.',
    street: 'Golf Course Extension Road',
    locality: 'Sector 65',
    postalCode: '122101',
    mallImg: 'assets/images/m1.jpg',
    floors: [
      { code: 'G', name: 'Ground Floor', order: 0 },
      { code: 'L1', name: 'First Floor', order: 1 },
    ],
    status: CATALOG_STATUSES.DRAFT,
    coverage: 'unknown',
  },
  {
    key: 'orion-bengaluru',
    cityKey: 'bengaluru',
    name: 'Orion Mall',
    slug: 'orion-mall',
    description: 'Brigade Gateway flagship mall fixture in Bengaluru.',
    street: 'Dr Rajkumar Road, Brigade Gateway',
    locality: 'Rajajinagar',
    postalCode: '560055',
    coordinates: [77.5549, 13.011],
    mallImg: 'assets/images/m2.jpg',
    floors: [
      { code: 'LG', name: 'Lower Ground', order: -1 },
      { code: 'G', name: 'Ground Floor', order: 0 },
      { code: 'L1', name: 'First Floor', order: 1 },
      { code: 'L2', name: 'Second Floor', order: 2 },
      { code: 'L3', name: 'Third Floor', order: 3 },
    ],
    status: CATALOG_STATUSES.ACTIVE,
    coverage: 'verified',
    verified: true,
    openingHours: WEEKDAY_MALL_HOURS,
  },
  {
    key: 'phoenix-bengaluru',
    cityKey: 'bengaluru',
    name: 'Phoenix Marketcity',
    slug: 'phoenix-marketcity',
    description: 'Whitefield shopping destination fixture in Bengaluru.',
    street: 'Whitefield Main Road',
    locality: 'Mahadevapura',
    postalCode: '560048',
    coordinates: [77.6964, 12.996],
    mallImg: 'assets/images/m3.jpg',
    floors: [
      { code: 'G', name: 'Ground Floor', order: 0 },
      { code: 'L1', name: 'First Floor', order: 1 },
      { code: 'L2', name: 'Second Floor', order: 2 },
    ],
    status: CATALOG_STATUSES.ACTIVE,
    coverage: 'verified',
    verified: true,
    openingHours: WEEKDAY_MALL_HOURS,
  },
];

const SHOP_FIXTURES: readonly ShopFixtureSpec[] = [
  {
    mallKey: 'ambience-gurgaon',
    brandKey: 'nike',
    externalKey: 'amb-nike-01',
    name: 'Nike',
    slug: 'nike',
    shopNumber: 'F-124',
    floorCodes: ['L1'],
    zone: 'Atrium West',
    description: 'Sports shoes for men, women, and kids alongside activewear and training apparel.',
    shopType: 'Sports shoes',
    shopImg: 'assets/images/m1.jpg',
    contactNumber: '0124-4001124',
    email: 'nike.ambience@example.com',
    website: 'https://www.nike.com',
    offerings: [
      { categorySlug: 'sports-shoes', audiences: ['MEN', 'WOMEN', 'KIDS'] },
      { categorySlug: 'sportswear', audiences: ['MEN', 'WOMEN'] },
    ],
    hoursMode: 'OVERRIDE',
    openingHours: WEEKDAY_MALL_HOURS,
    verified: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    brandKey: 'adidas',
    externalKey: 'amb-adidas-01',
    name: 'Adidas',
    slug: 'adidas',
    shopNumber: 'T-312',
    floorCodes: ['L3'],
    zone: 'North Wing',
    description: 'Adult sports shoes and performance sportswear store.',
    shopType: 'Sports shoes',
    shopImg: 'assets/images/m2.jpg',
    contactNumber: '0124-4001312',
    offerings: [
      { categorySlug: 'sports-shoes', audiences: ['MEN', 'WOMEN'] },
      { categorySlug: 'sportswear', audiences: ['MEN', 'WOMEN'] },
    ],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    brandKey: 'bata',
    externalKey: 'amb-bata-01',
    name: 'Bata',
    slug: 'bata',
    shopNumber: 'G-08',
    floorCodes: ['G'],
    description: 'Footwear for men, women, and kids plus everyday bags and accessories.',
    shopType: 'Footwear',
    shopImg: 'assets/images/m3.jpg',
    contactNumber: '0124-4001008',
    offerings: [
      { categorySlug: 'footwear', audiences: ['MEN', 'WOMEN', 'KIDS'] },
      { categorySlug: 'accessories', audiences: ['MEN', 'WOMEN'] },
    ],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    brandKey: 'zara',
    externalKey: 'amb-zara-01',
    name: 'Zara',
    slug: 'zara',
    shopNumber: 'S-204',
    floorCodes: ['L2'],
    zone: 'Central Atrium',
    description: 'Adult footwear, family clothing for men, women, and kids, and fashion accessories.',
    shopType: 'Clothing',
    shopImg: 'assets/images/m4.jpg',
    contactNumber: '0124-4002204',
    offerings: [
      { categorySlug: 'footwear', audiences: ['MEN', 'WOMEN'] },
      { categorySlug: 'clothing', audiences: ['MEN', 'WOMEN', 'KIDS'] },
      { categorySlug: 'accessories', audiences: ['MEN', 'WOMEN'] },
    ],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    brandKey: 'croma',
    externalKey: 'amb-croma-01',
    name: 'Croma',
    slug: 'croma',
    shopNumber: 'T-318',
    floorCodes: ['L3'],
    description: 'Electronics superstore carrying mobiles, laptops, and audio equipment.',
    shopType: 'Electronics',
    shopImg: 'assets/images/m1.jpg',
    offerings: [
      { categorySlug: 'electronics', audiences: ['MEN', 'WOMEN'] },
      { categorySlug: 'mobiles', audiences: ['MEN', 'WOMEN'] },
    ],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    brandKey: 'kfc',
    externalKey: 'amb-kfc-01',
    name: 'KFC',
    slug: 'kfc',
    shopNumber: 'FC-301',
    floorCodes: ['L3'],
    zone: 'Food Court',
    description: 'Fast food outlet serving fried chicken meals and beverages.',
    shopType: 'Fast food',
    cuisineIds: ['american', 'fast-food'],
    shopImg: 'assets/images/m2.jpg',
    offerings: [
      { categorySlug: 'fast-food', audiences: ['MEN', 'WOMEN', 'KIDS'] },
      { categorySlug: 'food-court', audiences: ['MEN', 'WOMEN', 'KIDS'] },
    ],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    brandKey: 'hamleys',
    externalKey: 'amb-hamleys-01',
    name: 'Hamleys',
    slug: 'hamleys',
    shopNumber: 'L2-11',
    floorCodes: ['L2'],
    description: 'Toys, board games, and interactive children play experiences.',
    shopType: 'Toys',
    shopImg: 'assets/images/m3.jpg',
    contactNumber: '0124-4002011',
    offerings: [{ categorySlug: 'toys', audiences: ['KIDS'] }],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    brandKey: 'levis',
    externalKey: 'amb-levis-01',
    name: "Levi's",
    slug: 'levis',
    shopNumber: 'L1-09',
    floorCodes: ['L1'],
    description: 'Adult denim clothing and leather accessories store with Sunday schedule override.',
    shopType: 'Clothing',
    shopImg: 'assets/images/m4.jpg',
    offerings: [
      { categorySlug: 'clothing', audiences: ['MEN', 'WOMEN'] },
      { categorySlug: 'accessories', audiences: ['MEN', 'WOMEN'] },
    ],
    hoursMode: 'OVERRIDE',
    openingHours: [
      { day: 'MON', intervals: [{ open: '10:00', close: '21:30' }] },
      { day: 'SUN', isClosed: true, intervals: [] },
    ],
    verified: true,
    staleVerification: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    externalKey: 'amb-lifestyle-01',
    name: 'Lifestyle',
    slug: 'lifestyle',
    shopNumber: 'G-101',
    floorCodes: ['G', 'L1'],
    description: 'Two-floor department store spanning Ground and First Floor.',
    shopType: 'Clothing',
    shopImg: 'assets/images/m1.jpg',
    contactNumber: '0124-4001101',
    offerings: [{ categorySlug: 'clothing', audiences: ['MEN', 'WOMEN', 'KIDS'] }],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    externalKey: 'amb-skylounge-01',
    name: 'Sky Lounge',
    slug: 'sky-lounge',
    shopNumber: 'R-1101',
    floorCodes: ['L11'],
    description: 'Late-night dining restaurant on Level 11 with overnight kitchen service.',
    shopType: 'Restaurant',
    cuisineIds: ['north-indian', 'continental'],
    shopImg: 'assets/images/m2.jpg',
    offerings: [{ categorySlug: 'restaurant', audiences: ['MEN', 'WOMEN'] }],
    hoursMode: 'OVERRIDE',
    openingHours: [
      { day: 'FRI', intervals: [{ open: '19:00', close: '02:00', endsNextDay: true }] },
      { day: 'SAT', intervals: [{ open: '19:00', close: '02:00', endsNextDay: true }] },
    ],
    verified: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    externalKey: 'amb-tempclosed-01',
    name: 'Garden Bistro',
    slug: 'garden-bistro',
    shopNumber: 'LG-04',
    floorCodes: ['LG'],
    description: 'Temporarily closed dining fixture retaining schedule configuration.',
    shopType: 'Restaurant',
    cuisineIds: ['italian'],
    shopImg: 'assets/images/m3.jpg',
    offerings: [{ categorySlug: 'restaurant', audiences: ['MEN', 'WOMEN', 'KIDS'] }],
    status: CATALOG_STATUSES.TEMPORARILY_CLOSED,
    previousStatus: CATALOG_STATUSES.ACTIVE,
    closureReason: 'Kitchen renovation fixture',
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'ambience-gurgaon',
    externalKey: 'amb-archived-01',
    name: 'Archived Pop-Up',
    slug: 'archived-pop-up',
    shopNumber: 'G-99',
    floorCodes: ['G'],
    description: 'Archived fixture excluded from public discovery and branch searches.',
    shopType: 'Accessories',
    shopImg: 'assets/images/m4.jpg',
    offerings: [{ categorySlug: 'accessories', audiences: ['MEN', 'WOMEN'] }],
    status: CATALOG_STATUSES.ARCHIVED,
    previousStatus: CATALOG_STATUSES.ACTIVE,
    hoursMode: 'INHERIT',
  },
  {
    mallKey: 'mgf-metropolitan',
    brandKey: 'zara',
    externalKey: 'mgf-zara-01',
    name: 'Zara',
    slug: 'zara',
    shopNumber: 'G-14',
    floorCodes: ['G'],
    description: 'Second Gurugram Zara outlet for city-wide brand search testing.',
    shopType: 'Clothing',
    shopImg: 'assets/images/m4.jpg',
    contactNumber: '0124-4098814',
    offerings: [
      { categorySlug: 'clothing', audiences: ['MEN', 'WOMEN', 'KIDS'] },
      { categorySlug: 'accessories', audiences: ['MEN', 'WOMEN'] },
    ],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'mgf-metropolitan',
    externalKey: 'mgf-pvr-01',
    name: 'PVR Cinemas',
    slug: 'pvr-cinemas',
    shopNumber: 'L2-01',
    floorCodes: ['L2'],
    description: 'Multiplex cinema screening regional and international releases.',
    shopType: 'Cinema',
    shopImg: 'assets/images/m1.jpg',
    offerings: [{ categorySlug: 'cinema', audiences: ['MEN', 'WOMEN', 'KIDS'] }],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'orion-bengaluru',
    brandKey: 'nike',
    externalKey: 'ori-nike-01',
    name: 'Nike',
    slug: 'nike',
    shopNumber: 'G-12',
    floorCodes: ['G'],
    description: 'Bengaluru Orion Mall Nike outlet for city isolation and search ranking tests.',
    shopType: 'Sports shoes',
    shopImg: 'assets/images/m1.jpg',
    offerings: [{ categorySlug: 'sports-shoes', audiences: ['MEN', 'WOMEN', 'KIDS'] }],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'orion-bengaluru',
    brandKey: 'adidas',
    externalKey: 'ori-adidas-01',
    name: 'Adidas',
    slug: 'adidas',
    shopNumber: 'L1-21',
    floorCodes: ['L1'],
    description: 'Bengaluru Orion Mall Adidas outlet.',
    shopType: 'Sports shoes',
    shopImg: 'assets/images/m2.jpg',
    offerings: [{ categorySlug: 'sports-shoes', audiences: ['MEN', 'WOMEN'] }],
    hoursMode: 'INHERIT',
    verified: true,
  },
  {
    mallKey: 'phoenix-bengaluru',
    brandKey: 'nike',
    externalKey: 'phx-nike-01',
    name: 'Nike',
    slug: 'nike',
    shopNumber: 'L1-05',
    floorCodes: ['L1'],
    description: 'Bengaluru Phoenix Marketcity Nike outlet.',
    shopType: 'Sports shoes',
    shopImg: 'assets/images/m1.jpg',
    offerings: [{ categorySlug: 'sports-shoes', audiences: ['MEN', 'WOMEN', 'KIDS'] }],
    hoursMode: 'INHERIT',
    verified: true,
  },
];

function buildVerification(
  verified: boolean | undefined,
  stale: boolean | undefined,
  refDate: Date,
): CatalogVerificationDTO | undefined {
  if (!verified) {
    return undefined;
  }
  const lastVerifiedAt = new Date(refDate.getTime());
  const reviewDueAt = new Date(refDate.getTime());
  if (stale) {
    lastVerifiedAt.setUTCDate(lastVerifiedAt.getUTCDate() - 120);
    reviewDueAt.setUTCDate(reviewDueAt.getUTCDate() - 30);
  } else {
    reviewDueAt.setUTCDate(reviewDueAt.getUTCDate() + 90);
  }
  return {
    lastVerifiedAt,
    reviewDueAt,
    verifiedBy: 'seed-gurgaon',
    source: 'Deterministic pilot fixture',
  };
}

/**
 * Idempotently seeds deterministic Gurgaon + companion pilot catalog fixtures.
 * Safe to invoke repeatedly without resetting unless options.reset is explicitly set.
 */
export async function seedCatalogFixtures(
  options: FixtureSeedOptions = {},
): Promise<FixtureSeedSummary> {
  const refDate = options.referenceDate ?? new Date();
  if (options.reset) {
    if (process.env.NODE_ENV === 'production' && !options.force) {
      throw new Error('Refusing --reset in NODE_ENV=production without --force');
    }
    await ShopModel.deleteMany({});
    await MallModel.deleteMany({});
    await BrandModel.deleteMany({});
    await CategoryModel.deleteMany({});
    await CityModel.deleteMany({});
  }

  const categoriesTouched = await seedDefaultCategories();
  const categoryDocs = await CategoryModel.find({});
  const categoryBySlug = new Map<string, CategoryDocument>();
  for (const cat of categoryDocs) {
    categoryBySlug.set(cat.slug, cat);
  }

  const cityByKey = new Map<
    string,
    { id: string; objectId: Types.ObjectId; name: string; cityCode: number }
  >();
  const cityIds: Record<string, string> = {};
  let citiesUpserted = 0;

  for (const spec of CITY_FIXTURES) {
    let cityDoc = await CityModel.findOne({ cityCode: spec.cityCode });
    if (!cityDoc) {
      cityDoc = await CityModel.findOne({ slug: spec.slug, countryCode: spec.countryCode });
    }
    const payload = {
      name: spec.name,
      displayName: spec.displayName,
      slug: spec.slug,
      aliases: spec.aliases,
      cityCode: spec.cityCode,
      state: spec.state,
      countryCode: spec.countryCode,
      timezone: spec.timezone,
      isActive: spec.isActive,
      ...(spec.center ? { center: { type: 'Point', coordinates: spec.center } } : {}),
    };
    if (!cityDoc) {
      cityDoc = new CityModel(payload);
    } else {
      cityDoc.set(payload);
    }
    await cityDoc.validate();
    await cityDoc.save();
    cityByKey.set(spec.key, {
      id: String(cityDoc._id),
      objectId: cityDoc._id as Types.ObjectId,
      name: cityDoc.name,
      cityCode: cityDoc.cityCode,
    });
    cityIds[spec.key] = String(cityDoc._id);
    citiesUpserted++;
  }

  const brandIdByKey = new Map<string, Types.ObjectId>();
  let brandsUpserted = 0;
  for (const spec of BRAND_FIXTURES) {
    const defaultCategoryIds = spec.defaultCategorySlugs
      .map((slug) => categoryBySlug.get(slug)?._id)
      .filter((id): id is CategoryDocument['_id'] => Boolean(id));

    let brandDoc = await BrandModel.findOne({ slug: spec.slug });
    const payload = {
      name: spec.name,
      slug: spec.slug,
      aliases: spec.aliases ?? [],
      description: spec.description,
      website: spec.website,
      logo: spec.logo,
      defaultCategoryIds,
      isActive: true,
    };
    if (!brandDoc) {
      brandDoc = new BrandModel(payload);
    } else {
      brandDoc.set(payload);
    }
    await brandDoc.validate();
    await brandDoc.save();
    brandIdByKey.set(spec.key, brandDoc._id as Types.ObjectId);
    brandsUpserted++;
  }

  const mallByKey = new Map<string, MallDocument>();
  const mallIds: Record<string, string> = {};
  let mallsUpserted = 0;

  for (const spec of MALL_FIXTURES) {
    const cityRef = cityByKey.get(spec.cityKey);
    if (!cityRef) {
      throw new Error(`Missing city fixture "${spec.cityKey}" for mall "${spec.slug}"`);
    }

    let mallDoc = await MallModel.findOne({ cityId: cityRef.objectId, slug: spec.slug });
    const payload = {
      name: spec.name,
      slug: spec.slug,
      cityId: cityRef.objectId,
      city: cityRef.name,
      cityCode: cityRef.cityCode,
      description: spec.description,
      addressDetails: {
        street: spec.street,
        locality: spec.locality,
        postalCode: spec.postalCode,
      },
      ...(spec.coordinates
        ? { location: { type: 'Point', coordinates: spec.coordinates } }
        : {}),
      mallImg: spec.mallImg,
      images: [spec.mallImg],
      contact: {
        ...(spec.phone ? { phone: spec.phone } : {}),
        ...(spec.website ? { website: spec.website } : {}),
      },
      website: spec.website,
      floors: spec.floors,
      status: spec.status,
      previousStatus: spec.previousStatus,
      closureReason: spec.closureReason,
      coverage: spec.coverage,
      verification: buildVerification(spec.verified, spec.staleVerification, refDate),
      openingHours: spec.openingHours ?? [],
      exceptions: spec.exceptions ?? [],
    };
    if (!mallDoc) {
      mallDoc = new MallModel(payload);
    } else {
      mallDoc.set(payload);
    }
    await mallDoc.validate();
    await mallDoc.save();
    mallByKey.set(spec.key, mallDoc);
    mallIds[spec.key] = String(mallDoc._id);
    mallsUpserted++;
  }

  let shopsUpserted = 0;
  for (const spec of SHOP_FIXTURES) {
    const mallDoc = mallByKey.get(spec.mallKey);
    if (!mallDoc) {
      throw new Error(`Missing mall fixture "${spec.mallKey}" for shop "${spec.externalKey}"`);
    }

    const resolvedOfferings = spec.offerings
      .map((item) => {
        const cat = categoryBySlug.get(item.categorySlug);
        if (!cat) return null;
        return {
          categoryId: cat._id,
          categorySlug: cat.slug,
          categoryName: cat.name,
          audiences: item.audiences,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const brandId = spec.brandKey ? brandIdByKey.get(spec.brandKey) : undefined;
    let shopDoc: ShopDocument | null = await ShopModel.findOne({
      mallId: mallDoc._id,
      externalKey: spec.externalKey,
    });
    if (!shopDoc) {
      shopDoc = await ShopModel.findOne({ mallId: mallDoc._id, slug: spec.slug });
    }

    const payload = {
      name: spec.name,
      slug: spec.slug,
      externalKey: spec.externalKey,
      mallId: mallDoc._id,
      mallName: mallDoc.name,
      city: mallDoc.city,
      ...(brandId ? { brandId } : {}),
      shopNumber: spec.shopNumber,
      floorCodes: spec.floorCodes,
      floorNo: spec.floorCodes[0] || 'G',
      zone: spec.zone,
      description: spec.description,
      shopType: spec.shopType,
      offerings: resolvedOfferings,
      cuisineIds: spec.cuisineIds ?? [],
      shopImg: spec.shopImg,
      images: [spec.shopImg],
      contactNumber: spec.contactNumber,
      contact: {
        ...(spec.contactNumber ? { phone: spec.contactNumber } : {}),
        ...(spec.email ? { email: spec.email } : {}),
        ...(spec.website ? { website: spec.website } : {}),
      },
      status: spec.status ?? CATALOG_STATUSES.ACTIVE,
      previousStatus: spec.previousStatus,
      closureReason: spec.closureReason,
      hoursMode: spec.hoursMode ?? 'INHERIT',
      openingHours: spec.openingHours ?? [],
      exceptions: spec.exceptions ?? [],
      verification: buildVerification(spec.verified, spec.staleVerification, refDate),
    };

    if (!shopDoc) {
      shopDoc = new ShopModel(payload);
    } else {
      shopDoc.set(payload);
    }
    await shopDoc.validate();
    await shopDoc.save();
    shopsUpserted++;
  }

  return {
    categoriesTouched,
    citiesUpserted,
    brandsUpserted,
    mallsUpserted,
    shopsUpserted,
    cityIds,
    mallIds,
  };
}
