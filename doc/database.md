# Proposed MongoDB design

Target for MC-015–023. See [current architecture](architecture.md), [requirements](requirements.md) and [API](api.md). No production records need migration. Use isolated development fixtures and preserve any existing developer data unless explicitly cleared.

## Ownership and keys

City 1 → many malls. Mall 1 → many shops. Brand 1 → many independent outlets. Category trees classify offerings. A shop occupies one or more embedded mall levels. Use MongoDB ObjectIds internally and string IDs in shared DTOs. Require timestamps, stable IDs and normalized slugs. Resolve city, mall and brand names by reference so renames cannot split records.

| Collection | Proposed fields and constraints |
|---|---|
| cities | name Gurugram, displayName Gurgaon, aliases [Gurgaon, Gurugram], slug gurugram, state Haryana, countryCode IN, timezone Asia/Kolkata, optional GeoJSON center, isActive. Resolve Bangalore/Bengaluru, Bombay/Mumbai and Madras/Chennai similarly. |
| malls | required cityId, name, slug, description, address with street/locality/postalCode, GeoJSON Point [longitude, latitude], contact, website, images, floors, openingHours, exceptions, status, verification, coverage. Reserve venueType default MALL and optional facilities for expansion. |
| brands | name, slug, aliases, logo, description, website and defaultCategoryIds. Defaults suggest assignments only. An outlet may differ from its parent. |
| categories | name, slug, aliases, parentId or null, icon, isActive. Reject cycles. Require reassignment before retiring a referenced category. |
| shops | required mallId, optional brandId for independent shops, externalKey, name, slug, shopNumber, floorCodes[], optional zone, offerings[], cuisineIds[], description, images, contact {phone, email, website}, hours override, exceptions, status, closureReason, reopenAt, verification. Preserve phone as text. |
| users | login identity, password hash, role, account status. Restrict registration to standard user. Future scoped grants reference venue or outlet IDs. |
| auditLogs | actorId, timestamp, action, entity type and ID, import batch ID, reason, redacted before/after changes. Admin-only reads. |
| Import batches | Track target mall, file digest, row keys, preview version, outcome and retry token. Set retention for source files. |

Use verification fields source, verifiedBy, lastVerifiedAt and reviewDueAt. Coverage values unknown, partial or verified distinguish an empty catalog from confirmed absence. Derive active counts and floor totals. Do not generate default ratings. Future collections include favorites, reviews, offers, advertisements and reports.

### Example records (illustrative, abbreviated)

```json
{
  "mall": {
    "id": "mall-a", "name": "Phoenix Marketcity", "cityId": "city-b",
    "floors": [
      {"code":"LG","name":"Lower Ground","order":-1},
      {"code":"G","name":"Ground Floor","order":0},
      {"code":"L1","name":"First Floor","order":1},
      {"code":"L2","name":"Second Floor","order":2},
      {"code":"L3","name":"Third Floor","order":3}
    ]
  },
  "brand": {"id":"brand-n","name":"Nike","slug":"nike"},
  "category": {"id":"foot","name":"Footwear","aliases":["Shoes"],"parentId":"fashion"},
  "shop": {
    "mallId":"mall-a","brandId":"brand-n","name":"Nike","shopNumber":"F-124",
    "floorCodes":["L1"],"status":"ACTIVE",
    "offerings":[
      {"categoryId":"sports-shoes","audiences":["MEN","WOMEN","KIDS"]},
      {"categoryId":"sportswear","audiences":["MEN","WOMEN"]}
    ],
    "hoursMode":"INHERIT"
  }
}
```

### Taxonomy seeds

| Family | Children |
|---|---|
| Fashion | Clothing, sportswear, footwear (sports shoes, casual shoes, formal shoes, sandals), accessories, watches, bags |
| Electronics | Mobiles, laptops, audio, gaming devices |
| Food and beverages | Restaurant, cafe, fast food, desserts, food court. Distinct cuisine tags such as North Indian, South Indian, Chinese and Italian. |
| Beauty and wellness | Cosmetics, salon, spa, skincare |
| Entertainment | Cinema, games, kids play area |
| Home and lifestyle | Furniture, home decor, kitchenware |
| Other | Toys, books, jewellery, pharmacy, supermarket, services |

Use stable audience codes MEN, WOMEN, KIDS and explicitly defined all-audience assignments. Unknown audiences do not imply every audience. Match category and audience inside the same offering using $elemMatch. Expand category descendants before filtering. Use exact membership in floorCodes. Enforce unique codes within a mall, allow basements, mezzanines and named levels, order by numeric order and guard occupied levels against removal.

### Lifecycle and time

DRAFT → ACTIVE ↔ TEMPORARILY_CLOSED → PERMANENTLY_CLOSED or ARCHIVED. Support direct archive from any live state. Record previous status and restore only after checking references. Public results require active city and visible mall. Temporarily closed stores retain a warning. Never include drafts, permanent closures or archived records in counts, search or public pages.

Use local weekday intervals, explicit closed days and dated exceptions. Example Monday 10:00–21:30. Model overnight end day explicitly and reject overlaps. Evaluate in city IANA timezone, inclusive start and exclusive end. Apply closure status first, then outlet date exception, mall date exception, outlet weekday override and inherited mall schedule. Unknown hours display “Hours unavailable”. Do not infer open status. Store audit instants in UTC.

### Indexes and growth

Unique city by country/state/slug, mall by cityId/slug, outlet by mallId/slug, brand and category by unique slug. Unique partial mallId/externalKey for imports. Index normalized aliases, malls by cityId/status/name/_id and shops by mallId/status/name/_id and brandId. Benchmark separate multikey indexes for offerings and floors. Avoid indexing parallel arrays together. Add 2dsphere on valid Points for nearby search. Check query plans against realistic volumes before adding caches or external search.

## MC-015 and MC-006 review: canonical keys and transition contract

Audit of current source models (`apps/api/src/models/`) and shared DTOs (`packages/shared/src/models/`) before `MC-016`–`MC-023`:

| Entity | Canonical primary key | Parent reference | Retained transition display fields | Known baseline gaps addressed in MC-006 / MC-016–022 |
|---|---|---|---|---|
| `City` | `_id` (`id: string` in DTO) | — | `cityCode: number` (legacy lookup/admin key) | `MC-016` added `displayName`, `aliases`, `slug`, `countryCode`, `timezone`, optional GeoJSON `center`, `isActive`, and internal `stateKey`/`normalizedAliases` with conflict checks and child sync. |
| `Mall` | `_id` (`id: string` in DTO) | `cityId: ObjectId` → `City._id` | `city: string`, `cityCode: number` (synced from `City`) | `MC-017` added `slug`, structured `addressDetails` + `address` sync, ordered unique `floors[]` + `noOffloor` sync, `location` GeoJSON, `contact`, `website`, `images[]`, `venueType`, `facilities`, `status`/`previousStatus`, `verification`, and `coverage`. `MC-021` added `openingHours`, dated `exceptions`, and evaluated `openingStatus`. |
| `Category` | `_id` (`id: string` in DTO) | `parentId: ObjectId \| null` → `Category._id` | `normalizedAliases` (internal) | `MC-018` added `CategoryModel` (`name`, unique `slug`, `aliases`, `parentId`, `icon`, `isActive`), default 7-family seed taxonomy, cycle rejection, descendant expansion, and retire/reassignment guard. |
| `Brand` | `_id` (`id: string` in DTO) | `defaultCategoryIds: ObjectId[]` → `Category._id` | `normalizedAliases` (internal) | `MC-019` added `BrandModel` (`name`, unique `slug`, `aliases`, `logo`, `description`, `website`, `defaultCategoryIds`, `isActive`) and city-wide brand branch lookup (`GET /api/v1/cities/:cityId/brands/:brandSlug/shops`). |
| `Shop` | `_id` (`id: string` in DTO) | `mallId: ObjectId` → `Mall._id` (plus optional `brandId: ObjectId` → `Brand._id`) | `mallName: string`, `city: string`, `floorNo`, `shopType` (synced) | `MC-020` added `brandId`, `externalKey`, `slug`, `shopNumber`, `floorCodes[]`, `zone`, `offerings[]`, `cuisineIds[]`, `images[]`, `contact`, `status`/`previousStatus`, `closureReason`, `reopenAt`, `verification`, and removed synthetic `rating` default (`4.5`). `MC-021` added `hoursMode` (`INHERIT`/`OVERRIDE`), `openingHours`, dated `exceptions`, and inherited/overridden `openingStatus`. |
| `User` | `_id` (`id: string` in DTO) | — | — | Registration role restriction (`MC-066`) tracked separately. |
| `AuditLog` | `_id` (`id: string` in DTO) | `entityType`, `entityId` | `entityName`, `actorEmail`, `action`, `summary`, `changes` | `MC-032` added immutable audit log collection (`createdAt` desc, `entityType`/`entityId`, `action` indexes) scrubbing credentials/tokens from `changes`. |

### Transition rules before V2 schema rollout (`MC-016`–`MC-022`)

1. **Internal ObjectIds, external string IDs**: Mongoose documents hold `Types.ObjectId` for `cityId` and `mallId`; `toJSON` transforms convert `_id`, `cityId`, and `mallId` to strings matching `@mallcity/shared` DTOs.
2. **Derived display fields**: `Mall.city` / `Mall.cityCode` and `Shop.mallName` / `Shop.city` are synchronized server-side on create, parent rename (`updateCity`, `updateMall`), and relationship backfill. Never use raw display strings as authoritative foreign keys once `cityId` / `mallId` exist.
3. **Transition read compatibility**: While legacy records or mocks may still lack `ObjectId` references prior to backfill, catalog queries accept `cityId` / `mallId` (`ObjectId` and legacy string `mallId`) and resolve `city` / `mallName` through canonical parents first with pre-backfill fallback only where `cityId` / `mallId` is absent.
4. **Safe backfill & rollback**: Use `npm run migrate:relationships -- --dry-run` to inventory counts, detect ambiguous parent matches (e.g., duplicate `mallName` across cities or conflicting `cityCode` vs `city`) and flag unresolved links before running `--apply` (which writes a rollback manifest) or `--rollback <manifest>`.
5. **Baseline indexes added for common queries**:
   - `cities`: `{ cityCode: 1 }` (unique), `{ countryCode: 1, stateKey: 1, slug: 1 }` (partial unique), `{ normalizedAliases: 1 }`, `{ isActive: 1, name: 1 }`, `{ name: 1, state: 1 }`, `{ center: '2dsphere' }` (sparse).
   - `malls`: `{ cityId: 1, slug: 1 }` (partial unique), `{ cityId: 1, status: 1, name: 1, _id: 1 }`, `{ cityId: 1, name: 1 }`, `{ city: 1, name: 1 }`, `{ cityCode: 1 }`, `{ location: '2dsphere' }` (sparse).
   - `categories`: `{ slug: 1 }` (unique), `{ parentId: 1, name: 1 }`, `{ normalizedAliases: 1 }`, `{ isActive: 1, name: 1 }`.
   - `brands`: `{ slug: 1 }` (unique), `{ normalizedAliases: 1 }`, `{ isActive: 1, name: 1 }`.
   - `shops`: `{ mallId: 1, slug: 1 }` (partial unique), `{ mallId: 1, externalKey: 1 }` (partial unique), `{ mallId: 1, status: 1, name: 1, _id: 1 }`, `{ mallId: 1, floorCodes: 1, name: 1 }`, `{ mallId: 1, 'offerings.categoryId': 1, 'offerings.audiences': 1 }`, `{ brandId: 1, status: 1, name: 1 }`, `{ mallId: 1, name: 1 }`, `{ mallId: 1, floorNo: 1, name: 1 }`, `{ mallId: 1, shopType: 1, name: 1 }`, `{ city: 1, name: 1 }`.
