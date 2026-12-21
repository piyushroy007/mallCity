# MallCity Project Memory & Activity Log

This document serves as the persistent memory for the MallCity project. It records chronological milestones, decisions, task completions, and context so any future developer or agent understands the complete project lineage and never loses context.

---

## Project Inception & Timeline

### [Phase 0] Repository Analysis & Specification Extraction

- **Date**: September 13, 2026
- **Actor**: Antigravity Assistant & Piyush Roy
- **Activity**:
    - Thoroughly audited the legacy and predecessor implementations (`Malls-City`, `mallCity2.2`, and `mallCity`).
    - Extracted complete catalog of 5 main pages, 17 API endpoints, Mongoose models, and NgRx store architecture.
    - Generated `mallcity_full_architecture_and_feature_spec.md` as the master reference.

### [Phase 1] Architecture Alignment & Decision Finalization

- **Date**: September 13, 2026
- **Actor**: Piyush Roy & Antigravity Assistant
- **Key Decisions**:
    1. Frontend: Angular with **NgRx everywhere** (universal state management) + **Angular Material**.
    2. Backend: **100% strict TypeScript** with Express + MongoDB & Mongoose.
    3. Security: Explicit **Role-Based Access Control (RBAC)** (`role: 'admin' | 'user'`).
    4. Repository: **Unified Monorepo** (`apps/web`, `apps/api`, `packages/shared`).
    5. Governance files mandated: `memory.md`, `architecture.md`, `doc.md`, `style.md`, `linting.md`.

### [Phase 2] Monorepo Initialization & Governance Scaffolding

- **Date**: September 13, 2026
- **Actor**: Antigravity Assistant
- **Activity**:
    - Created core governance files:
        - `architecture.md`: Visual architecture and directory maps.
        - `doc.md`: Architectural Decision Records (ADRs).
        - `memory.md`: Chronological log and persistent knowledge base.
        - `style.md`: Strict UI/UX design tokens and styling constraints.
        - `linting.md`: Linting standards and code quality instructions.
    - Established monorepo root configurations (`package.json`, `tsconfig.base.json`).

### [Phase 3] Unified Monorepo Implementation & Build Verification

- **Date**: September 13, 2026
- **Actor**: Antigravity Assistant
- **Activity**:
    - Implemented `@mallcity/shared` workspace with typed DTOs and contracts (`UserDTO`, `CityDTO`, `MallDTO`, `ShopDTO`, `UserRole`).
    - Implemented `@mallcity/api` in 100% strict TypeScript:
        - Mongoose models (`User` with bcrypt pre-save hashing & `role`, `City` with indexed `cityCode`, `Mall`, `Shop`).
        - Full CRUD endpoints with Joi validation middlewares.
        - Role-Based Access Control (`verifyToken`, `requireRole('admin')`).
        - Daily rotated Winston logger + Morgan integration.
        - Admin seeder (`npm run seed:admin`) and index sync (`npm run sync:indexes`).
    - Implemented `@mallcity/web` in Angular with NgRx & Angular Material:
        - Reusable shell components (`HeaderComponent` with role badges & conditional admin access, `FooterComponent`, `CardComponent`).
        - Directives (`HighlightsColorDirective`, `RepeatitemsDirective`).
        - NgRx store with Actions, Reducers, Effects, Selectors, and Logger Meta-reducer for Cities, Malls, Shops, and Auth.
        - Public discovery pages: Home (city dropdown selector), Malls list (grid with detail/like/share actions), Shops list (compound floor & category filter engine).
        - Auth page: Dual-mode Login / Sign Up with reactive forms & password match validator.
        - Admin console: Split-pane City management (CRUD + validation), Mall registration (image upload preview & cascading state/city selectors), Shop registration.
        - Route guards: `AuthGuard` and `RoleGuard(['admin'])`.
    - Verified full monorepo build: `npm run build` cleanly compiled both `@mallcity/api` and `@mallcity/web` with zero errors.

### [Phase 4] Documentation & Quick Start Orchestration Alignment

- **Date**: September 13, 2026
- **Actor**: Antigravity Assistant
- **Activity**:
    - Upgraded [README.md](../README.md) to a comprehensive project guide including monorepo layout, environment configuration, credentials, and developer Quick Start commands.
    - Synchronized [doc.md](doc.md) with an Operational Runbook section linking to the canonical root `README.md`.

### [Phase 5] Remote GitHub Repository Synchronization

- **Date**: September 14, 2026
- **Actor**: Antigravity Assistant & Piyush Roy
- **Activity**:
    - Verified git credentials and confirmed safety of `.gitignore` (safeguarding `.env`, `logs/`, `dist/`, and `node_modules/`).
    - Staged 153 repository files across `apps/api`, `apps/web`, `packages/shared`, and root governance specifications.
    - Created commit `e80d66d` ("feat: rebuild MallCity into Angular NgRx monorepo with strict TypeScript API, RBAC, and governance docs").
    - Pushed cleanly to remote repository `origin master` (`https://github.com/piyushroy007/mallCity.git`).

### [Phase 6] Admin Panel Split-Pane Layout for Malls and Stores

- **Date**: October 2, 2026
- **Actor**: Antigravity Assistant & Piyush Roy
- **Activity**:
    - Upgraded the Admin Panel (`/admin`) tabs for both **Malls** and **Stores** into split-pane layouts identical to the **Cities** tab:
        - Left side (7 cols): Existing items table with real-time text search filtering, paginator (`MatPaginator`), image thumbnail previews with fallbacks, and metadata badges.
        - Right side (5 cols): Glassmorphism card housing the creation form with image upload (preview & 15MB size check) and input validation.
    - Created reusable `MallAdminListComponent` (`app-mall-admin-list`) and `StoreAdminListComponent` (`app-store-admin-list`).
    - Connected NgRx selectors `selectMalls` and `selectShops` with async pipe, dispatching `getMallList` and `getShopList` on component initialization.
    - Verified full production build (`npm run build:web`) compiling cleanly with 0 errors.

---

## Incremental Feature Roadmap & Progress

- [x] Comprehensive repo analysis & architecture documentation
- [x] Governance & guideline documents (`memory.md`, `architecture.md`, `doc.md`, `style.md`, `linting.md`)
- [x] Root monorepo workspace configuration (`apps/*`, `packages/*`)
- [x] `packages/shared`: Common DTOs, interfaces, and role contracts
- [x] `apps/api`: TypeScript backend with Mongoose, Auth/RBAC, and full CRUD
- [x] `apps/web`: Angular frontend with NgRx store, Angular Material, and RBAC guards
- [x] Public discovery pages: Home (City selection), Malls list, Shops list (Compound filter)
- [x] Admin dashboard: Split-pane City, Mall, and Store management (Existing List + Add Form)
- [x] Role-based access control: Admin vs User permissions enforced across frontend & backend
- [x] Verification and end-to-end build testing (`npm run build`)
- [x] Quick Start commands synchronized in `README.md` and `doc.md`
- [x] Synchronized and pushed to GitHub repository (`origin/master`)

---

_Note for Agents and Contributors: When you implement or modify any feature or make any architectural change, append your entry to this `memory.md` file following the established format._

## 2026-12-13 — Gurgaon pilot planning checkpoint

Branch `feature/architecture-improvements`. Source baseline e73945a. Historical completion claims above apply to their original scope.

| Phase                        | Status                | Evidence or next checkpoint                                                                                                  |
| ---------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Existing catalog             | Partially implemented | Guest browsing, basic filters, JWT and admin creation in source. See [inventory](requirements.md). No runtime certification. |
| Documentation organization   | Completed             | 6a3e367 tracker, 488b9dd consolidation, 4f1998f flat doc folder and e73945a single README.                                   |
| Product planning MC-014      | Completed             | Captured scope, [expansion](future.md), [model](database.md), [API](api.md) and [test cases](e2e.md).                        |
| Design review                | Awaiting samples      | MC-060. Show original phone, tablet and desktop samples. Record explicit approval before redesign implementation.            |
| Data foundation              | Planned               | Review MC-015 then schema, typed contracts, regression harness and fixtures. No production data to migrate.                  |
| Admin and data onboarding    | Planned               | Mall-scoped Excel and CSV rehearsal, verification and reversible archive.                                                    |
| Public discovery and release | Planned               | Search, filters, hours, directions, SEO and release checks.                                                                  |
| Expansion                    | Deferred              | See F01–F14. No feature implementation in progress at this checkpoint.                                                       |

Agreed India first, Gurgaon and Gurugram aliases, worldwide-compatible model, guest access, brands separate from outlets, multiple floors, per-offering audiences, dining and cuisine, cinema, entertainment, mall hours with shop overrides and city-wide shopping intent. Preserve green identity with centralized colour variables and disabled ad placements. Defer new venue types, parking, metro and facilities, paid placements, manager roles, reviews and offers. Visual approval remains pending.

For each checkpoint append date, phase and status, decision and rationale, affected IDs, changes, verification and evidence, blockers and next step. Keep prior entries. Update [tasks](todos.md) and feature cases together.

## 2026-12-13 — MC-060 design review

In progress, awaiting approval. Open [mc060.html](mc060.html) locally from a checkout. The standalone sample uses relative repository images and fictional Gurgaon listings. The review toolbar switches between five screens, viewport widths and states. No application integration, real contacts, ads, account access or writes.

Checked Chromium at 360, 390, 768 and 1440 px for horizontal overflow on all five screens. Tested empty and error views, public sample banners, Shoes across four outlets and L3 narrowing to Adidas, and Sports shoes narrowing to Nike and Adidas. These are prototype checks only. Next record feedback and explicit approval before implementing any redesign.

## 2026-12-13 — Concept 1 approved, homepage delivered

MC-060 completed on explicit approval. MC-068 implemented the responsive Angular home, persistent header mode, local fonts and [central theme](style.md). City-specific brand discovery uses shop names until Brand IDs arrive. Empty catalogs show search suggestions. The original preview remains separate. MC-043 continues for other layouts and ad slots.

Production build passed with one Bootstrap critical CSS selector warning. Chromium with fixture APIs passed at 360, 768 and 1440px including theme persistence and city-specific brand navigation. Live catalog, other browsers and authenticated admin screens still need verification. Keep future changes aligned with the [smoke test](e2e.md).

## 2026-12-13 — MC-069 · Quick start verified

**Standing maintenance rule from the project owner** — Keep the root [README](../README.md) current with every necessary command. Whenever a change introduces, renames or removes a setup, configuration, development, build, seed, migration, maintenance, test or deployment step, update the README in the same change. Include prerequisites, working directory, order, separate terminals, defaults and side effects. Check commands against workspace scripts and run safe checks. Link other guides to the README instead of duplicating commands.

A clean source snapshot passed npm ci, the shared workspace build, admin seeding on disposable MongoDB, API health and admin login (HTTP 200), Angular dev startup, the homepage Chromium smoke test and npm run build. Angular reported a Bootstrap critical CSS selector warning. The API workspace start script expects dist/server.js but TypeScript emits dist/apps/api/src/server.js. Verified the actual compiled entry point with a separate health check.

## 2026-12-14 — MC-015 & MC-006 · Canonical relationships and migration rehearsal

- **Phase & status:** Data foundation (`MC-015` Done, `MC-006` Done; `MC-043` paused to `To do` after homepage/theme so `MC-016` can proceed cleanly).
- **Decisions:** Chose `City._id`, `Mall._id` (`cityId: ObjectId` ref `'City'`), and `Shop._id` (`mallId: ObjectId` ref `'Mall'`) as canonical relationship keys with string IDs in shared DTOs via `toJSON` transforms. Retained `Mall.city` / `Mall.cityCode` and `Shop.mallName` / `Shop.city` as transition display fields synchronized server-side on create, parent updates, and backfill.
- **Changes:** Documented the relationship contract and baseline index plan in [database.md](database.md); updated `MallDTO`/`ShopDTO` in `@mallcity/shared`; added `cityId` and `ObjectId` `mallId` refs and compound indexes to `CityModel`, `MallModel`, and `ShopModel`; extracted relationship resolution, transition filters, and parent rename sync into `catalog-relationship.service.ts`; wired Joi validation + failed-upload cleanup on mall/shop writes; fixed admin form `cityId` attachment and city-scoped mall lookup; added `relationship-migration.service.ts`, `migrate-relationships` CLI (`--dry-run`, `--apply`, `--rollback`, `--explain`), `test:api` rehearsal suite, and updated [README.md](../README.md).
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run migrate:relationships -- --help`, `npm run test:api` (3/3 tests passing: schema/index checks, dry-run/ambiguity/unresolved/idempotent backfill/rollback manifest roundtrip, and city/mall rename child preservation), and `npm run build` (`build:api` + `build:web`, with the known Bootstrap `.form-floating>~label` selector warning) all passed.
- **Blockers & next step:** No local `mongod` service is installed in this Windows environment, so live MongoDB `sync:indexes` and `--explain` execution plans should be run on the MongoDB host when exercising real data. Next: start `MC-016` (City schema).

## 2026-12-14 — MC-016 · City schema and alias queries

- **Phase & status:** Data foundation (`MC-016` Done).
- **Decisions:** Added `displayName`, `aliases`, `slug`, `countryCode` (default `'IN'`), `timezone` (default `'Asia/Kolkata'` for `'IN'`, required valid IANA ID otherwise), optional GeoJSON `center`, and `isActive` (default `true`) on `CityDTO` / `CityModel`. Indexed internal `stateKey` and `normalizedAliases` (removed from `toJSON` output) and declared a partial unique index `{ countryCode: 1, stateKey: 1, slug: 1 }` so pre-migration records without slugs do not block `sync:indexes`. Preserved existing slugs on city updates unless explicitly changed.
- **Changes:** Added `GeoPointDTO` and shared `city.utils.ts` helpers (`normalizeCityText`, `normalizeSlug`, `isValidIanaTimezone`, `isValidGeoPoint`, `buildCityAliases`) in `@mallcity/shared`; updated `CityDTO`/`CreateCityDTO`/`UpdateCityDTO`/`CheckCityResponseDTO`; upgraded `CityModel` schema/hooks/indexes and `city.validator.ts`; extracted `city.service.ts` (`buildCityListFilter`, `listCities`, `findCityForCheck`, `createCityRecord`); made `catalog-relationship.service.ts` alias-aware and `isActive`-aware; added `PATCH /:cityId` and `/api/v1/cities` route alias; updated `HomeComponent` to use `displayName` and `aliases`; added `apps/api/tests/city.schema.test.ts` and normalized-alias `--explain` check in `migrate-relationships.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:api` (8/8 tests passing across `city.schema.test.ts` and `relationship.test.ts`), and `npm run build` (`build:api` + `build:web`, with the existing Bootstrap `.form-floating>~label` warning) all passed.
- **Blockers & next step:** Live MongoDB `sync:indexes` and `--explain` verification remain pending on a host running `mongod`. Next: start `MC-017` (Mall schema).

## 2026-12-14 — MC-017 · Mall schema and overview service

- **Phase & status:** Data foundation (`MC-017` Done).
- **Decisions:** Added `slug`, structured `addressDetails` (bidirectionally synced with summary `address`), ordered unique `floors[]` (auto-derived from `noOffloor` when omitted and synced back on floor changes), GeoJSON `location` + derived Google Maps `directionsUrl`, `contact`, `website`, `images[]`, `venueType` (`'MALL'` default), `facilities[]`, publication lifecycle (`status`, `previousStatus`, `closureReason`, `reopenAt`), `verification`, and `coverage` (`'unknown'` default). Declared partial unique `{ cityId: 1, slug: 1 }`, `{ cityId: 1, status: 1, name: 1, _id: 1 }`, and sparse `2dsphere` `{ location: '2dsphere' }` indexes. Reserved `openingHours` and `exceptions` for `MC-021`.
- **Changes:** Added shared `catalog.types.ts` and `mall.utils.ts` (`normalizeFloorCode`, `normalizeAndSortFloors`, `buildDefaultFloors`, `formatAddressSummary`, `buildGoogleMapsDirectionsUrl`) in `@mallcity/shared`; extended `MallDTO`/`CreateMallDTO`/`UpdateMallDTO`; extracted shared Mongoose sub-schemas in `common.schemas.ts` and Joi rules in `common.validator.ts`; upgraded `MallModel` and `mall.validator.ts`; extracted `mall.service.ts` (`listMalls`, `getMallOverview`, `createMallRecord`); added occupied-floor removal guard and archive `previousStatus` tracking in `updateMallAndSyncChildren`; added `GET /:mallId`, `PUT/PATCH /:mallId`, `/api/v1/malls`, and `GET /api/v1/cities/:cityId/malls`; added `apps/api/tests/mall.schema.test.ts` and updated `migrate-relationships.ts` `--explain` checks.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:api` (13/13 tests passing across `mall.schema.test.ts`, `city.schema.test.ts`, and `relationship.test.ts`), and `npm run build` (`build:api` + `build:web`, with the existing Bootstrap `.form-floating>~label` warning) all passed.
- **Blockers & next step:** Live MongoDB `sync:indexes` and `--explain` verification remain pending on a host running `mongod`. Next: start `MC-018` (Categories).

## 2026-12-14 — MC-018 · Categories taxonomy and API

- **Phase & status:** Data foundation (`MC-018` Done).
- **Decisions:** Added hierarchical `CategoryModel` (`name`, unique `slug`, `aliases`, `normalizedAliases`, `parentId`, `icon`, `isActive`) plus shared `AUDIENCE_CODES` (`MEN`, `WOMEN`, `KIDS`), `ShopOfferingDTO`, and the 7-family `DEFAULT_CATEGORY_TAXONOMY`. Enforced cycle rejection on parent updates and required `reassignToCategoryId` (excluding descendants and self) before retiring a category referenced by active children or shops (supporting both `offerings.categoryId` and legacy `shopType`).
- **Changes:** Added `category.dto.ts` and `category.utils.ts` (`buildCategoryTree`, `wouldCreateCategoryCycle`, `expandCategoryDescendantIds`, `DEFAULT_CATEGORY_TAXONOMY`) in `@mallcity/shared`; added `category.model.ts` (exported in `models/index.ts` and synced in `sync-indexes.ts`), `category.validator.ts`, `category.service.ts`, `category.controller.ts`, `category.router.ts` (mounted at `/api/v1/categories` and `/api/v1/category`), and `apps/api/tests/category.schema.test.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:api` (16/16 tests passing across 4 suites), and `npm run build` (`build:api` + `build:web`) all passed.
- **Blockers & next step:** Live MongoDB `sync:indexes` verification pending on a MongoDB host. Next: start `MC-019` (Brands).

## 2026-12-14 — MC-019 · Brands schema and city branch lookup

- **Phase & status:** Data foundation (`MC-019` Done).
- **Decisions:** Added `BrandModel` (`name`, unique `slug`, `aliases`, `normalizedAliases`, `logo`, `description`, `website`, `defaultCategoryIds` ref `'Category'`, `isActive`) and extracted shared `buildSlugAndAliases` helper into `slug.utils.ts` for reuse across `CategoryModel` and `BrandModel`. Implemented `GET /api/v1/cities/:cityId/brands/:brandSlug/shops` using visible malls in the target city and supporting both `brandId` and legacy name-based fallback before `MC-020`.
- **Changes:** Added `brand.dto.ts` (`BrandDTO`, `CreateBrandDTO`, `UpdateBrandDTO`, `BrandBranchDTO`, `CityBrandBranchesResponseDTO`) and `slug.utils.ts` in `@mallcity/shared`; added `brand.model.ts` (exported in `models/index.ts` and synced in `sync-indexes.ts`), `brand.validator.ts`, `brand.service.ts`, `brand.controller.ts`, `brand.router.ts` (mounted at `/api/v1/brands` and `/api/v1/brand`), city brand branch route in `city.router.ts`, and `apps/api/tests/brand.schema.test.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:api` (18/18 tests passing across 5 suites), and `npm run build` (`build:api` + `build:web`) all passed.
- **Blockers & next step:** Live MongoDB `sync:indexes` verification pending on a MongoDB host. Next: start `MC-020` (Shop model).

## 2026-12-14 — MC-020 · Shop model, offerings $elemMatch, and lifecycle APIs

- **Phase & status:** Data foundation (`MC-020` Done).
- **Decisions:** Upgraded `ShopModel` with `brandId` (optional ref `'Brand'`), `externalKey`, `slug`, `shopNumber`, normalized `floorCodes[]`, `zone`, `offerings[]` (`categoryId` + `audiences`), `cuisineIds[]`, `images[]`, `contact`, publication/closure lifecycle (`status`, `previousStatus`, `closureReason`, `reopenAt`), and `verification`. Removed synthetic `rating: 4.5` default. Declared separate multikey indexes on `floorCodes` and `offerings` (avoiding parallel-array compound indexes) plus partial unique `(mallId, slug)` and `(mallId, externalKey)`.
- **Changes:** Extended `ShopDTO`/`CreateShopDTO`/`UpdateShopDTO` and added `ShopDetailResponseDTO` in `shop.dto.ts`; upgraded `shop.model.ts` and `shop.validator.ts`; added `shop.service.ts` (`listShops` with exact `floorCodes` membership and `$elemMatch` category-descendant + audience filtering, `getShopDetail`, `createShopRecord` with mall floor-code validation, `updateShopRecord` supporting moving malls, and `archiveShopRecord`/`restoreShopRecord` checking parent mall/city visibility); updated `shop.controller.ts`, `shop.router.ts`, `mall.router.ts` (`GET /:mallId/shops`), `routers/index.ts` (`/v1/shops`), `catalog-relationship.service.ts`, and `migrate-relationships.ts`; added `apps/api/tests/shop.schema.test.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:api` (20/20 tests passing across 6 suites), and `npm run build` (`build:api` + `build:web`) all passed.
- **Blockers & next step:** Live MongoDB `sync:indexes` and `--explain` verification pending on a MongoDB host. Next: start `MC-021` (Hours model).

## 2026-12-14 — MC-021 · Hours model, timezone evaluation, and open-now filtering

- **Phase & status:** Data foundation (`MC-021` Done).
- **Decisions:** Added structured weekly schedules (`WeekdayScheduleDTO`), explicit closed days, overnight intervals (`endsNextDay`), and dated exceptions (`DatedExceptionDTO`) to `MallModel` and `ShopModel`, plus `hoursMode` (`INHERIT` | `OVERRIDE`) on `ShopModel`. Enforced same-day and cross-day overnight overlap rejection via Mongoose `pre('validate')` hooks and Joi validators. Implemented timezone-aware `evaluateOpeningStatus` following strict precedence (closure status -> outlet dated exception -> mall dated exception -> outlet weekday override -> inherited mall schedule -> `UNKNOWN` `"Hours unavailable"`) with inclusive open and exclusive close boundaries.
- **Changes:** Added `hours.dto.ts` and `hours.utils.ts` (`validateWeeklySchedule`, `validateDatedExceptions`, `evaluateOpeningStatus`, `getLocalDateParts`, `parseTimeMinutes`) in `@mallcity/shared`; updated `mall.dto.ts`, `shop.dto.ts`, `common.schemas.ts`, `mall.model.ts`, `shop.model.ts`, `common.validator.ts`, `mall.validator.ts`, `shop.validator.ts`, `catalog-relationship.service.ts`, `mall.service.ts`, `shop.service.ts`, `mall.controller.ts`, and `shop.controller.ts` with `openNow`/`at` filtering and computed `openingStatus`; added `apps/api/tests/hours.schema.test.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:api` (24/24 tests passing across 7 suites), and `npm run build` (`build:api` + `build:web`, with the existing Bootstrap `.form-floating>~label` warning) all passed.
- **Blockers & next step:** Live MongoDB `sync:indexes` verification pending on a MongoDB host. Next: start `MC-022` (Shared DTOs & `MC-010`).

## 2026-12-14 — MC-022 & MC-010 · Shared DTOs and zero explicit TypeScript `any`

- **Phase & status:** Data foundation (`MC-022` and `MC-010` Done).
- **Decisions:** Added shared response, pagination, error, Indian reference, audit, import, dashboard, and unified search contracts in `@mallcity/shared` (`api.dto.ts`, `admin.dto.ts`, `pagination.utils.ts`). Eliminated every explicit TypeScript `any` (`42 -> 0`: 21 in `apps/api/src`, 21 in `apps/web/src`, 0 in `packages/shared/src`) instead of leaving exceptions, using `unknown` error narrowing, `Record<string, unknown>` Mongoose `toJSON` transforms, typed `MutationResponseDTO<T>` HTTP clients, generic NgRx `Action`/`ActionReducer<S>`, and typed `Event` element assertions.
- **Changes:** Added `packages/shared/src/models/api.dto.ts`, `admin.dto.ts`, and `packages/shared/src/utils/pagination.utils.ts` (exported via `packages/shared/src/index.ts`); typed `auth.controller.ts`, `city.controller.ts`, `auth.middleware.ts`, `error.middleware.ts` (`ApiErrorDTO`), `upload.middleware.ts`, `catchAsync.ts`, `server.ts`, and `brand`/`category`/`city`/`mall`/`shop`/`user` Mongoose models; typed `CityService`, `MallService`, `ShopService`, `RepeatitemsDirective`, `loggerMetaReducer`, `AppReducer`, and 6 component `Event` handlers in `apps/web`; added `apps/api/tests/shared.dto.test.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:api` (26/26 tests passing across 8 suites), `npm run build` (`build:api` + `build:web`), and source scan showing 0 remaining explicit `any` occurrences all passed.
- **Blockers & next step:** Live MongoDB `sync:indexes` verification pending on a MongoDB host. Next: start `MC-023` (Gurgaon fixtures & seed).

## 2026-12-14 — MC-023 · Deterministic Gurgaon pilot fixtures and idempotent seeder

- **Phase & status:** Data foundation (`MC-023` Done).
- **Decisions:** Created `seedCatalogFixtures` with idempotent upserts (no duplicates on re-runs, explicit `--reset` gated behind non-production or `--force`) covering the Gurgaon pilot directory fixture (`Nike`, `Adidas`, `Bata`, `Zara`, `Croma`, `KFC`, `Hamleys`, `Levi's`, `Lifestyle`, `Sky Lounge`, temporarily closed, archived, draft mall, stale verification), duplicate `Zara` in `MGF Metropolitan`, empty `Noida`, inactive test city, and `Bengaluru` companion malls (`Orion Mall`, `Phoenix Marketcity`). Used only existing repository `assets/images/*.jpg` paths without synthetic ratings.
- **Changes:** Added `apps/api/src/fixtures/gurgaon.fixtures.ts` and `apps/api/src/scripts/seed-gurgaon.ts`; added `seed:gurgaon` scripts to `apps/api/package.json` and root `package.json`; synchronized root `README.md` (`MC-069`); added `apps/api/tests/gurgaon.fixtures.test.ts`.
- **Verification:** `npm run test:api` (27/27 tests passing across 9 suites, confirming double-run idempotency and all Mall directory fixture query assertions) and `npm run build` (`build:api` + `build:web`) all passed. Live MongoDB `npm run seed:gurgaon` execution pending on a MongoDB host.
- **Blockers & next step:** Live `seed:gurgaon` run against local MongoDB pending on a host with `mongod`. Next: start `MC-061` (Playwright & CI workflow).

## 2026-12-14 — MC-061 · Playwright harness and CI workflow

- **Phase & status:** Data foundation (`MC-061` Done).
- **Decisions:** Added `@playwright/test` with dual-mode execution (`E2E_MODE=live` against Express API + seeded MongoDB 7 in GitHub Actions CI, and fixture-backed offline smoke mode using local `Chrome`/Chromium against the production `apps/web/dist/mallcity-web` bundle). Replaced `wait-on` in CI with a dependency-free `curl` readiness check and configured trace/screenshot uploads on failure.
- **Changes:** Added `playwright.config.ts`, `e2e/serve-web.mjs`, `e2e/fixtures/catalog-fixtures.ts`, `e2e/smoke.spec.ts`, `.github/workflows/ci.yml`, updated `.gitignore`, root `package.json`/`package-lock.json` (`test:e2e`, `test:e2e:smoke`), and `README.md` (`MC-069`).
- **Verification:** `npm run test:e2e` passed 4/4 Playwright tests in local Chrome (`E2E-P01/P02/P23`, `E2E-Q02` theme persistence reload, `E2E-A01/A02` `/admin` auth redirect, `E2E-Q01` 360/768/1440px viewport overflow checks) in 5.6s against the production web build. Live MongoDB CI run (`e2e-seeded-mongodb`) will exercise live API + `seed:gurgaon` on push.
- **Blockers & next step:** GitHub Actions live CI execution requires pushing the branch. Next: complete remaining Foundation items `MC-002`, `MC-003`, and `MC-004`.

## 2026-12-14 — MC-002 · Thin HTTP controllers backed by typed services

- **Phase & status:** Data foundation (`MC-002` Done).
- **Decisions:** Extracted remaining direct Mongoose and JSON-loading logic out of `auth.controller.ts`, `city.controller.ts`, and `log.controller.ts` into typed services (`auth.service.ts`, `city.service.ts` Indian reference helpers, `log.service.ts`), bringing direct `Model.` references in `apps/api/src/controllers/*.ts` to zero (`0`) alongside earlier `MC-016`–`MC-020` service extractions (`mall.service.ts`, `shop.service.ts`, `category.service.ts`, `brand.service.ts`, `catalog-relationship.service.ts`). Enforced standard `USER` role on subsequent registrations after first-admin bootstrap (`registerUser`).
- **Changes:** Added `apps/api/src/services/auth.service.ts`, `apps/api/src/services/log.service.ts`, and Indian city catalog helpers in `city.service.ts`; updated `auth.controller.ts`, `city.controller.ts`, and `log.controller.ts`; added `apps/api/tests/services.mc002.test.ts`.
- **Verification:** Controller scan confirmed `0` direct `Model.` calls across controllers; `npm run test:api` (29/29 tests passing across 10 suites) and `npm run build` (`build:api` + `build:web`) all passed.
- **Blockers & next step:** Next: complete `MC-003` (Standardize request validation and uploaded file cleanup).

## 2026-12-14 — MC-003 · Standardized Joi validation and temp upload cleanup

- **Phase & status:** Data foundation (`MC-003` Done).
- **Decisions:** Removed global `{ allowUnknown: true }` option inheritance from `validate.middleware.ts` by checking an outer `.unknown(true)` envelope while keeping strict `allowUnknown: false` inside every declared `body`, `query`, and `params` schema (blocking arbitrary/unknown keys such as `role` injection on `POST /auth/`). Extended `cleanupUploadedFiles(req)` to remove both `req.file` and `req.files` on validation errors before returning 400. Added validators to previously unvalidated GET param/query routes and `POST /api/v1/logs`.
- **Changes:** Updated `validate.middleware.ts`, `city.validator.ts`, `mall.validator.ts`, `shop.validator.ts`, `category.validator.ts`, `brand.validator.ts`, added `log.validator.ts`, wired `validate(...)` in all 6 routers (`city`, `mall`, `shop`, `category`, `brand`, `log`), and added `apps/api/tests/validation.mc003.test.ts`.
- **Verification:** `npm run test:api` (32/32 tests passing across 11 suites) and `npm run build` (`build:api` + `build:web`) all passed.
- **Blockers & next step:** Next: complete `MC-004` (Review JWT storage & session lifecycle policy + lifecycle tests).

## 2026-12-14 — MC-004 · Session lifecycle policy (ADR 007) and E2E tests

- **Phase & status:** Data foundation (`MC-004` Done) — **Foundation Phase 2 complete (`MC-015`–`MC-023`, `MC-061`, `MC-002`–`MC-004`, `MC-006`, `MC-010`)**.
- **Decisions:** Documented ADR 007 in `doc/doc.md` tracing login, reload, expiry, logout, and admin access, comparing `localStorage` bearer JWT, pure `HttpOnly` cookie sessions, and the recommended target hybrid (`HttpOnly` refresh cookie + short-lived in-memory access token) with deployment constraints (`Access-Control-Allow-Credentials`, proxy `trust proxy`, `SameSite`), CSRF controls, and token revocation (`tokenVersion`). Recorded concrete implementation follow-ups (`verifyToken` returning `401` instead of `403` for expired tokens, stale `currentUser` clearing, refresh cookie endpoint) directly under linked `MC-066`. Extracted shared Playwright mock API fixture helper into `e2e/fixtures/mock-api.ts`.
- **Changes:** Added ADR 007 to `doc/doc.md`; added `apps/api/tests/auth.lifecycle.test.ts` and `e2e/session-lifecycle.spec.ts` plus shared `e2e/fixtures/mock-api.ts`; refactored `e2e/smoke.spec.ts` to share `attachApiFixturesIfOffline`.
- **Verification:** `npm run test:api` (33/33 tests passing across 12 suites) and `npm run test:e2e` (6/6 Playwright tests passing in local Chrome across reload, expiry, logout, regular-user denial, and responsive smoke journeys) both passed cleanly.
- **Blockers & next step:** Next: begin **Admin Operations Phase 3** with `MC-024` (City management UI & API enhancements).

## 2026-12-14 — MC-024 · Admin City management V2 UI and visibility controls

- **Phase & status:** Admin operations (`MC-024` Done).
- **Decisions:** Added dedicated `adminCities` NgRx slice property fetched with `?includeInactive=true` (`getAdminCityList`, `toggleCityActive`) so deactivated cities remain manageable in Admin while public discovery keeps showing only active cities, refreshing both public `cities` and `adminCities` on every write. Fixed `AddCityComponent` to reset its form only after `addCityNameSuccess`/`updateCitySuccess` so failed writes preserve user inputs. Used centralized `--color-*`, `--highlight`, `--badge`, and responsive scroll containers with zero hardcoded color literals.
- **Changes:** Updated `Material.Module.ts`, `city.service.ts` (`includeInactive` query option and `toggleCityActive`), `app.model.ts`, `app.state.ts`, `app.selector.ts`, `app.action.ts`, `app.reducers.ts`, `app.effects.ts`, `AddCityComponent`, `CityListComponent`, `e2e/fixtures/mock-api.ts`, and added `e2e/admin-cities.spec.ts`.
- **Verification:** `npm run test:api` (33/33 passing across 12 suites), `npm run build` (`build:api` + `build:web`), and `npm run test:e2e` (7/7 Playwright Chrome specs passing, including E2E-A03/A04/A05) all passed.
- **Blockers & next step:** Next: `MC-025` (Admin Mall management create/edit/lifecycle UI).

## 2026-12-14 — MC-025 · Admin Mall management create, edit, upload, archive, and restore

- **Phase & status:** Admin operations (`MC-025` Done).
- **Decisions:** Added `archiveMallRecord` and `restoreMallRecord` (`POST /api/v1/malls/:mallId/archive` and `/restore`), keeping child shop statuses intact on mall archive/restore so separately archived shops are never revived on restore. Caught and fixed a visibility gap in `listShops` so public shop queries always exclude outlets under unpublished/archived malls or inactive cities. Extended `validate.middleware.ts` with `normalizeMultipartBody` JSON parsing (`addressDetails`, `contact`, etc.) and `$hasFile` context for image-only `PATCH/PUT` updates.
- **Changes:** Updated `validate.middleware.ts`, `mall.validator.ts`, `mall.service.ts`, `shop.service.ts`, `mall.controller.ts`, `mall.router.ts`; updated `MallService`, NgRx `adminMalls`/`updateMall`/`archiveMall`/`restoreMall`, `MallsComponent`, and `MallAdminListComponent` (status pills, edit mode, error-preserving reset, archive/restore); added `apps/api/tests/mall.lifecycle.test.ts`, expanded `e2e/fixtures/mock-api.ts`, and added `e2e/admin-malls.spec.ts`.
- **Verification:** `npm run test:api` (35/35 passing across 13 suites), `npm run build` (`build:api` + `build:web`), and `npm run test:e2e` (8/8 Playwright Chrome specs passing, including E2E-A06 to E2E-A10) all passed.
- **Blockers & next step:** Next: `MC-026` (Floor management UI & API integration).

## 2026-12-14 — MC-026 · Admin Floor management UI & NgRx ID matching fix

- **Phase & status:** Admin operations (`MC-026` Done).
- **Decisions:** Added dedicated `FloorsComponent` integrated into `AdminHomeComponent` tabs (`Dashboard -> Cities -> Malls -> Floors -> Stores`) with direct jump links from each Mall table row, using `@mallcity/shared` `normalizeAndSortFloors` / `normalizeFloorCode`, inline 409 Conflict error display + `Revert`, and standard `LG / G / L1 / L2` preset helper. Fixed a real NgRx reducer bug (`sameEntityId` in `app.reducers.ts`) where missing `_id` fields caused `undefined === undefined` to overwrite all rows temporarily during `updateCitySuccess` and `updateMallSuccess`/`restoreMallSuccess`.
- **Changes:** Added `apps/web/src/app/features/admin/components/floors/floors.component.{ts,html,scss}`; updated `app.module.ts`, `AdminHomeComponent`, `MallsComponent`, `MallAdminListComponent`, `app.reducers.ts`; updated `e2e/fixtures/mock-api.ts` (occupied-floor 409 guard) and added `e2e/admin-floors.spec.ts`.
- **Verification:** `npm run build` (`build:api` + `build:web`) and `npm run test:e2e` (9/9 Playwright Chrome specs passing, including `E2E-A18`) both passed cleanly.
- **Blockers & next step:** Next: `MC-027` (Category management UI).

## 2026-12-14 — MC-027 · Admin Category management UI

- **Phase & status:** Admin operations (`MC-027` Done).
- **Decisions:** Added `CategoryService` and `CategoriesComponent` integrated under the Admin `Categories` tab supporting root/child creation, comma-separated synonyms (`aliases`), cycle rejection surfacing, retire-with-reassignment bar (preserving errors when un-reassigned referenced categories return 409 Conflict), and restore. Shared `wouldCreateCategoryCycle` from `@mallcity/shared` in `e2e/fixtures/mock-api.ts` for offline cycle simulation.
- **Changes:** Added `apps/web/src/app/core/services/category.service.ts` and `apps/web/src/app/features/admin/components/categories/categories.component.{ts,html,scss}`; added `CATEGORY`/`BRAND` endpoints in `app.constant.ts`; wired into `app.module.ts` and `AdminHomeComponent`; expanded `e2e/fixtures/mock-api.ts` and added `e2e/admin-categories.spec.ts`.
- **Verification:** `npm run build` (`build:api` + `build:web`) and `npm run test:e2e` (10/10 Playwright Chrome specs passing, including `E2E-A17`) passed cleanly.
- **Blockers & next step:** Next: `MC-028` (Brand management UI).

## 2026-12-14 — MC-028 · Admin Brand management UI

- **Phase & status:** Admin operations (`MC-028` Done).
- **Decisions:** Added `BrandService` (`listBrands`, `getCityBrandBranches`, `createBrand`, `updateBrand`, `archiveBrand`, `restoreBrand`) and `BrandsComponent` integrated under the Admin `Brands` tab supporting shared brand creation/editing, default categories assignment (non-destructive to outlet-level overrides), logo preview/fallback, and archive/restore filtering.
- **Changes:** Added `apps/web/src/app/core/services/brand.service.ts` and `apps/web/src/app/features/admin/components/brands/brands.component.{ts,html,scss}`; wired into `app.module.ts` and `AdminHomeComponent`; expanded `e2e/fixtures/mock-api.ts` for `/api/v1/brands` and added `e2e/admin-brands.spec.ts`.
- **Verification:** `npm run build:web` and `npm run test:e2e` (11/11 Playwright Chrome specs passing, including `E2E-A23`) passed cleanly in `812c5cb`.
- **Blockers & next step:** Next: `MC-029` (Edit and move outlets UI).

## 2026-12-14 — MC-029 · Admin Outlet Create, Edit, Offerings, and Move UI

- **Phase & status:** Admin operations (`MC-029` Done).
- **Decisions:** Upgraded `ShopService`, NgRx `adminShops` state (`getAdminShopList`, `updateShop`, `archiveShop`, `restoreShop` using `sameEntityId`), `StoresComponent`, and `StoreAdminListComponent` to support outlet creation/editing/moving across malls, automatic floor pruning when moving malls, shared `brandId` selection, dynamic per-row `offerings` (`categoryId` + `MEN`/`WOMEN`/`KIDS`), `shopNumber`/`zone`/`contact` fields, and `shop.validator.ts` `$hasFile` update support.
- **Changes:** Updated `apps/api/src/validators/shop.validator.ts`, `apps/web/src/app/core/services/shop.service.ts`, `apps/web/src/app/shared/store/app.{model,state,selector,action,reducers,effects}.ts`, `apps/web/src/app/features/admin/components/stores/stores.component.{ts,html,scss}`, `apps/web/src/app/features/admin/components/store-list/store-list.component.{ts,html,scss}`; added `/api/v1/shop` CRUD & validation in `e2e/fixtures/mock-api.ts`; added `e2e/admin-outlets.spec.ts`.
- **Verification:** `npm run test:api` (35/35 pass), `npm run build` (`build:api` + `build:web`), and `npm run test:e2e` (12/12 Playwright Chrome specs passing, including `E2E-A11`–`A13`, `A15`, `A26`) passed cleanly in `45f9587`.
- **Blockers & next step:** Next: `MC-030` (Archive and restore outlets UI).

## 2026-12-14 — MC-030 · Admin Archive and Restore Outlets UI

- **Phase & status:** Admin operations (`MC-030` Done).
- **Decisions:** Added two-step inline confirmation (`Archive` -> `Confirm` / `Cancel`) and `Restore` actions on `StoreAdminListComponent` wired to `StoresComponent` (`archiveShop`/`restoreShop` NgRx actions), paired with the `Archived` status filter pill and resetting edit mode if an edited outlet is archived.
- **Changes:** Updated `apps/web/src/app/features/admin/components/store-list/store-list.component.{ts,html}` and `apps/web/src/app/features/admin/components/stores/stores.component.{ts,html}`; added `e2e/admin-archive-restore.spec.ts` testing confirmation cancel/accept, public directory removal, `Archived` filter restore to `ACTIVE`, and `DRAFT` prior-status preservation.
- **Verification:** `npm run test:api` (35/35 pass), `npm run build` (`build:api` + `build:web`), and `npm run test:e2e` (13/13 Playwright Chrome specs passing, including `E2E-A14`) passed cleanly in `7cba0cc`.
- **Blockers & next step:** Next: `MC-031` (Temporary closure UI).

## 2026-12-14 — MC-031 · Admin & Public Temporary Closure Lifecycle

- **Phase & status:** Admin operations (`MC-031` Done).
- **Decisions:** Added conditional `closureReason` and `reopenAt` date inputs on both Mall and Outlet admin editors, one-click JSON `Reopen` table actions clearing `closureReason`/`reopenAt` without touching `openingHours`/`hoursMode`, `Temp Closed` filter pill on `MallAdminListComponent`, and public closure notices on `MallListComponent` & `ShopListComponent`. Fixed `.mdc-floating-label` / `.mdc-notched-outline` `pointer-events: none` in `styles.scss` so Material outlined selects do not intercept clicks.
- **Changes:** Updated `apps/api/src/services/{shop,catalog-relationship}.service.ts`, `apps/api/tests/hours.schema.test.ts`, `apps/web/src/styles.scss`, `apps/web/src/app/features/admin/components/{malls,mall-list,stores,store-list}/*`, `apps/web/src/app/features/{malls,shops}/*`, `e2e/fixtures/mock-api.ts`, and `e2e/admin-temporary-closure.spec.ts` (plus hardened `e2e/admin-archive-restore.spec.ts`).
- **Verification:** `npm run test:api` (35/35 pass), `npm run build` (`build:api` + `build:web`), and `npm run test:e2e` (14/14 Playwright Chrome specs passing, including `E2E-A21`) passed cleanly in `b3aceff`.
- **Blockers & next step:** Next: `MC-032` (Audit log model, instrumentation, API, and Activity UI).

## 2026-12-14 — MC-032 · Admin Audit Log Model, API, Instrumentation, and Activity Tab

- **Phase & status:** Admin operations (`MC-032` Done).
- **Decisions:** Added `AuditLogModel` (`createdAt`, `entityType`, `entityId`, `action` indexes) and `audit-log.service.ts` with secret-stripping (`password`/`token`/`secret`/`hash`), `updateShopWithDiff` accurate transition classification (`MOVE`/`TEMP_CLOSE`/`REOPEN`/`PUBLISH`/`UPDATE`), and admin-only `GET /api/v1/audit-logs`. Built `AuditLogService` + `ActivityComponent` under Admin `Activity` tab auto-refreshing on tab switch.
- **Changes:** Added `apps/api/src/models/audit-log.model.ts`, `apps/api/src/services/audit-log.service.ts`, `apps/api/src/validators/audit-log.validator.ts`, `apps/api/src/controllers/audit-log.controller.ts`, `apps/api/src/routers/audit-log.router.ts`, `apps/api/tests/audit-log.test.ts`; instrumented `city`, `mall`, `shop`, `category`, `brand` controllers + `shop.service.ts` `updateShopWithDiff`; added `apps/web/src/app/core/services/audit-log.service.ts`, `apps/web/src/app/features/admin/components/activity/*`, `AdminHomeComponent` tab + `mock-api.ts` + `e2e/admin-activity.spec.ts`.
- **Verification:** `npm run test:api` (37/37 pass), `npm run build` (`build:api` + `build:web`), and `npm run test:e2e` (15/15 Playwright Chrome specs passing, including `E2E-A22`) passed cleanly in `525e763`.
- **Blockers & next step:** Next: `MC-033` (Excel & CSV bulk import workflow).

## 2026-12-14 — MC-033 · Admin Bulk CSV & Excel Outlet Import

- **Phase & status:** Admin operations (`MC-033` Done).
- **Decisions:** Added `exceljs` to `@mallcity/api` (verified root `npm ci` lockstep), `uploadSpreadsheet` memory upload middleware, and `/api/v1/imports/malls/:mallId/{template,preview,commit}` supporting both RFC-4180 CSV and multi-sheet `.xlsx` templates (`Outlets` + `Reference`). Dry-run validates `externalKey` uniqueness, target `mallSlug`, mall `floorCodes`, active categories, `AUDIENCE_CODES`, status, and optional `hoursOverride` schedules; commit executes idempotently by `(mallId, externalKey)` and writes an `IMPORT_COMMIT` audit entry. In `e2e/fixtures/mock-api.ts`, added fallback lookup by `os.tmpdir()` filename when Chromium CDP strips local `File` bytes on mocked uploads.
- **Changes:** Updated `apps/api/package.json`, `package-lock.json`, `apps/api/src/middlewares/upload.middleware.ts`, `apps/api/src/routers/index.ts`; added `apps/api/src/{services,controllers,validators,routers}/import.*`, `apps/api/tests/import.service.test.ts`; added `apps/web/src/app/core/services/import.service.ts`, `apps/web/src/app/features/admin/components/import/*`; wired `Import` tab into `AdminHomeComponent` and `AppModule`; added import endpoints to `mock-api.ts` and `e2e/admin-import.spec.ts` (plus `e2e/admin-temporary-closure.spec.ts` selector hardening).
- **Verification:** `npm run test:api` (38/38 pass), `npm run build` (`build:api` + `build:web`), `npm ci` lockstep, and `npm run test:e2e` (16/16 Playwright Chrome specs passing, including `E2E-A20`) passed cleanly in `9c9e0d4`.
- **Blockers & next step:** Next: `MC-062` (Dashboard summary, weekly hours & dated exceptions editor, and draft workflow).

## 2026-12-14 — MC-062 · Admin Dashboard, Hours/Exceptions Editor, and Draft Publish Workflow

- **Phase & status:** Admin operations (`MC-062` Done).
- **Decisions:** Added admin-only `GET /api/v1/admin/dashboard-summary` returning live `DashboardSummaryDTO` breakdown and rendered `<app-admin-overview-dashboard>` above the Admin tabs (keeping `Cities` at tab index `0` for existing workflow compatibility while deep-linking status pills into status-filtered `Malls` and `Stores` tabs and auto-refreshing on NgRx mutation actions). Built reusable `HoursEditorComponent` supporting weekly `MON–SUN` times/closed toggles, dated exceptions, live `@mallcity/shared` schedule validation, and outlet `INHERIT`/`OVERRIDE` toggle; added incomplete Draft->Active publish guards on Mall and Shop services.
- **Changes:** Added `apps/api/src/services/dashboard.service.ts`, `apps/api/src/{controllers,routers}/admin-ops.*`, `apps/api/tests/dashboard.draft.test.ts`; updated `shop.service.ts`, `catalog-relationship.service.ts`, and `routers/index.ts`; added `apps/web/src/app/core/services/admin-ops.service.ts` and `apps/web/src/app/features/admin/components/{dashboard,hours-editor}/*`; integrated into `MallsComponent`, `MallAdminListComponent`, `StoresComponent`, `StoreAdminListComponent`, `AdminHomeComponent`, `AppModule`; expanded `mock-api.ts` + added `e2e/admin-dashboard-hours.spec.ts`.
- **Verification:** `npm run test:api` (39/39 pass), `npm run build` (`build:api` + `build:web`), and `npm run test:e2e` (17/17 Playwright Chrome specs passing, including `E2E-A19`, `E2E-A24`, `E2E-A25`) passed cleanly in `1f842c4`.
- **Blockers & next step:** Next: `MC-063` (Verification metadata & review workflow).

## 2026-12-14 — MC-063 · Verification Metadata, Admin Verify Flow, and Coverage Reporting

- **Phase & status:** Admin operations (`MC-063` Done).
- **Decisions:** Added dedicated `verifyCatalogEntity` (`POST /api/v1/admin/verify/:entityType/:entityId`) and `getVerificationCoverageReport` (`GET /api/v1/admin/verification-report`) separated from routine entity updates so unverified contact/unit edits never overwrite `verification.lastVerifiedAt` or `verifiedBy`. Added inline `Verify` source prompt + status display on `MallAdminListComponent` & `StoreAdminListComponent` (refreshing `Dashboard` summary due counts via `AdminOpsService.summaryRefresh$`) and `Verified`/`Unverified` display on public `/shops` cards. Fixed `APIS.ADMIN_OPS` (`/v1/admin`) in `app.constant.ts` so `AdminOpsService` hits admin-ops routes cleanly.
- **Changes:** Added `apps/api/src/services/verification.service.ts`, `apps/api/src/validators/admin-ops.validator.ts`, `apps/api/tests/verification.service.test.ts`; updated `admin-ops.{controller,router}.ts`, `app.constant.ts`, `admin-ops.service.ts`, `dashboard.component.ts`, `malls`, `mall-list`, `stores`, `store-list`, `shops/shop-list.component.html`, `e2e/fixtures/mock-api.ts`, and added `e2e/admin-verification.spec.ts`.
- **Verification:** `npm run test:api` (40/40 pass), `npm run build` (`build:api` + `build:web`), and `npm run test:e2e` (18/18 Playwright Chrome specs passing, including `E2E-P25`) passed cleanly in `142bd8d`.
- **Blockers & next step:** Next: `MC-065` (Dining & cuisine integration).

## 2026-12-14 — MC-065 · Dining Taxonomy & Cuisine Filtering Integration

- **Phase & status:** Admin & Public transition (`MC-065` Done; Admin Phase 3 complete!).
- **Decisions:** Added canonical `CUISINE_OPTIONS` and `formatCuisineLabel` helper in `@mallcity/shared`, `cuisineIds` multi-select + offering/cuisine chips in Admin `StoresComponent` / `StoreAdminListComponent`, dedicated `/dining` route (`food-and-beverages` descendant filter via backend `listShops`), top-nav `Dining` link, dynamic cuisine filter pills and chips on `ShopListComponent`, and dining fixtures (`Garden Bistro`) + category descendant expansion in `mock-api.ts`.
- **Changes:** Updated `packages/shared/src/models/shop.dto.ts`, `apps/web/src/app/app-routing.module.ts`, `header.component.html`, `admin/components/{stores,store-list}/*`, `features/shops/shop-list.component.*`, `e2e/fixtures/{catalog-fixtures,mock-api}.ts`; added `apps/api/tests/cuisine.dining.test.ts` and `e2e/public-dining.spec.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:api` (41/41 pass), `npm run build` (`build:api` + `build:web`), and `npm run test:e2e` (19/19 Playwright Chrome specs passing, including `E2E-P22`) passed cleanly in `d70caa8`.

## 2026-12-14 — MC-001 · Separate NgRx Feature States (`city`, `mall`, `shop`)

- **Phase & status:** Public directory & structural Phase 4 (`MC-001` Done).
- **Decisions:** Replaced the monolithic `globalState` NgRx store (`app.{action,effects,model,reducers,selector,state}.ts`) with independent `city`, `mall`, and `shop` slices under `apps/web/src/app/shared/store/{city,mall,shop}/` + `entity.utils.ts` (`sameEntityId`). Registered all three slices and effects cleanly in `AppModule`, migrated all 9 public/admin callers to per-slice actions and loading/error selectors (`selectCityLoading`/`selectCityError`, `selectMallLoading`/`selectMallError`, `selectShopLoading`/`selectShopError`), and added a fast `tsc --noEmit` + `esbuild` + `node --test` unit test runner (`npm run test:web`) proving overlapping requests and errors remain isolated without Karma overhead.
- **Changes:** Added `apps/web/src/app/shared/store/{entity.utils.ts,city/*,mall/*,shop/*}`, `apps/web/tsconfig.test.json`, `apps/web/scripts/run-tests.mjs`, `apps/web/tests/store-isolation.test.ts`, `e2e/store-isolation.spec.ts`; updated `app.module.ts`, `home`, `malls/mall-list`, `shops/shop-list`, `admin/{add-city,malls,floors,stores,import,dashboard}`, `apps/web/package.json`, root `package.json`, `README.md` (`MC-069`), and `doc/todos.md`; deleted monolithic `app.{action,effects,model,reducers,selector,state}.ts`.
- **Verification:** `npm run test:web` (3/3 pass), `npm run test:api` (41/41 pass), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (21/21 Playwright Chrome specs passing), and 0 explicit TypeScript `any` occurrences in `0b0a239`.

## 2026-12-14 — MC-005 · Lazy-Load Angular Feature Routes & Chunks

- **Phase & status:** Public directory & structural Phase 4 (`MC-005` Done).
- **Decisions:** Extracted `SharedModule` (`CardComponent`, directives, `MaterialModule`, `FormsModule`, `ReactiveFormsModule`, `RouterModule`) and split `AdminModule`, `MallsModule`, `ShopsModule`, and `AuthModule` into lazy `loadChildren` bundles while keeping `HomeComponent`, shell components, and root NgRx `city`/`mall`/`shop` stores eager in `AppModule`. Implemented `CanMatch` alongside `CanActivate` in `AuthGuard` and `RoleGuard` so unauthenticated/unauthorized visitors redirect before downloading admin bundles, and added `pathMatch: 'full'` to legacy redirects (`core/mallslist`, `core/shopslist`, `auth`).
- **Changes:** Added `apps/web/src/app/shared/shared.module.ts`, `apps/web/src/app/features/{admin/admin.module.ts,auth/auth.module.ts,malls/malls.module.ts,shops/shops.module.ts}`, and `e2e/lazy-routes.spec.ts`; updated `app.module.ts`, `app-routing.module.ts`, `auth.guard.ts`, `role.guard.ts`, `doc/todos.md`.
- **Verification:** `npm run build` emits 4 separate lazy feature chunks (`features-admin-admin-module` 202.23 kB, `features-shops-shops-module` 20.01 kB, `features-malls-malls-module` 10.55 kB, `features-auth-auth-module` 8.36 kB) while `main` drops from 1.11 MB to 966.47 kB; `npm run test:web` (3/3 pass), `npm run test:api` (41/41 pass), `npm run test:e2e` (23/23 Playwright Chrome specs pass), and 0 explicit TypeScript `any`.

## 2026-12-15 — MC-008 & MC-067 · Server-Side Bounded Pagination & Admin/Public Adoption

- **Phase & status:** Public directory & structural Phase 4 (`MC-008` & `MC-067` Done).
- **Decisions:** Added bounded server-side pagination (`page >= 1`, `1 <= limit <= 100`), deterministic `{ name: 1, _id: 1 }` ordering, and server-side `q`/`status` + parent-visibility filtering before paging across `listMallsPaged`, `listShopsPaged`, `mall.controller.ts`, and `shop.controller.ts`. Preserved legacy array responses when neither `page` nor `limit` is passed and returned `PagedResponseDTO` (`{ items, meta }`) when paginated. Extended NgRx `mall` & `shop` slices with `getPagedMalls`, `getAdminPagedMalls`, `getPagedShops`, `getAdminPagedShops` plus mutation refresh tracking (`lastAdminQuery` / `lastPublicQuery`), and migrated `MallAdminListComponent`, `StoreAdminListComponent`, `MallListComponent`, and `ShopListComponent` to server-driven pagination that resets cleanly to page 1 on any filter change.
- **Changes:** Updated `apps/api/src/validators/{mall,city,shop}.validator.ts`, `apps/api/src/services/{catalog-relationship,mall,shop}.service.ts`, `apps/api/src/controllers/{mall,shop}.controller.ts`; added `apps/api/tests/pagination.mc008.test.ts`; updated `apps/web/src/app/core/services/{mall,shop}.service.ts`, `apps/web/src/app/shared/store/{mall,shop}/*`, `admin/components/{mall-list,malls,store-list,stores,import}/*`, `features/{malls,shops}/*`, `apps/web/tests/store-isolation.test.ts`, `e2e/fixtures/mock-api.ts`; added `e2e/pagination.spec.ts`; updated `doc/{todos,requirements,memory}.md`.
- **Verification:** `npm run test:web` (4/4 pass), `npm run test:api` (44/44 pass across 19 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (25/25 Playwright Chrome specs passing), and 0 explicit TypeScript `any` occurrences in `f3b26d6`.

## 2026-12-15 — MC-034 · Home Autocomplete, City Disambiguation & Recent History

- **Phase & status:** Public directory Phase 4 (`MC-034` Done).
- **Decisions:** Added keyboard-navigable `MatAutocomplete` on Home search covering city names, display names, states, and aliases (`Gurgaon`/`Gurugram`, `Bangalore`/`Bengaluru`) alongside active malls & brands; disambiguated duplicate same-name cities in both the `<select>` picker (`::id` suffix when duplicates exist, keeping single-name `Bengaluru` backwards-compatible) and an inline `#disambiguate-city` chooser banner on ambiguous direct search; added popular city chips (`#popular-cities`) and `RecentHistoryService` (`localStorage` recent malls & recent searches) with `#recent-history` + `Clear history`; passed canonical `cityId` through `HomeComponent`, `MallService.getAllMalls`, and `mock-api.ts`. Also stabilized `e2e/pagination.spec.ts` tab select waits.
- **Changes:** Added `apps/web/src/app/core/services/recent-history.service.ts` and `e2e/home-discovery.spec.ts`; updated `apps/web/src/app/features/home/home.component.{ts,html,scss}`, `apps/web/src/app/core/services/mall.service.ts`, `apps/web/src/app/features/malls/mall-list.component.ts`, `e2e/fixtures/mock-api.ts`, `e2e/pagination.spec.ts`, and `doc/{todos,requirements,memory}.md`.
- **Verification:** `npm run test:web` (4/4 pass), `npm run test:api` (44/44 across 19 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (27/27 Playwright Chrome specs passing including `E2E-P03`, `E2E-P23`, and 360/768/1440px responsive overflow check), 0 literal colors in `home.component.scss`, and 0 explicit TypeScript `any` in `d7e7c72`.

## 2026-12-15 — MC-035 · City Mall Discovery Controls & Coverage Badges

- **Phase & status:** Public directory Phase 4 (`MC-035` Done).
- **Decisions:** Added server-derived `activeShopCount` (aggregated active/closed outlet count) and validated `sort=name|stores` support to `listMalls`, `listMallsPaged`, `mall.validator.ts`, `city.validator.ts`, and `mall.controller.ts` (plus `mock-api.ts` parity). Upgraded `CardComponent` with a `<ng-content select="[meta]">` projection slot and fallback loop guard, and upgraded `MallListComponent` (`/malls`) with result count pill, search box, `Open now` filter toggle, `Name (A–Z)` / `Most Active Stores` sorting (each resetting `page = 1`), coverage badges (`Verified catalog`, `Partial catalog`, `Coverage unknown`), error/retry & empty-city CTAs, and CSS-token responsive styling.
- **Changes:** Updated `apps/api/src/{validators/{mall,city}.validator.ts,services/mall.service.ts,controllers/mall.controller.ts}`, `apps/api/tests/pagination.mc008.test.ts`, `apps/web/src/app/shared/components/card/card.component.{ts,html}`, `apps/web/src/app/core/services/mall.service.ts`, `apps/web/src/app/features/malls/mall-list.component.{ts,html,scss}`, `e2e/fixtures/mock-api.ts`, and `doc/{todos,requirements,memory}.md`; added `e2e/mall-discovery.spec.ts`.
- **Verification:** `npm run test:web` (4/4 pass), `npm run test:api` (45/45 across 19 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (28/28 Playwright Chrome specs passing including `E2E-P04`–`P07`, `E2E-P24`), 0 literal colors in `mall-list.component.scss`, and 0 explicit TypeScript `any` in `6bab8d5`.

## 2026-12-15 — MC-036 · Dedicated Mall Overview Page (`/malls/:slugOrId`) & Per-Floor Counts

- **Phase & status:** Public directory Phase 4 (`MC-036` Done).
- **Decisions:** Added `floorCounts?: Record<string, number>` on `MallDTO` and populated active per-floor outlet counts inside `getMallOverview` (plus `mock-api.ts` `GET /api/v1/malls/:slugOrId` handler). Built `MallOverviewComponent` under lazy `MallsModule` (`/malls/:slugOrId`) rendering mall banner, address, phone/website/directions/share links, live status & weekly/holiday schedule, ordered floors grid (`normalizeAndSortFloors(...).floors`) linking to filtered `/shops?floor=...`, facilities, paginated mall-scoped directory isolating Mall A branches cleanly (`E2E-P09`), and 404/retry fallback; added `Overview` button on `/malls` cards. Also hardened `mat-form-field` select click helpers in `e2e/admin-outlets.spec.ts`.
- **Changes:** Updated `packages/shared/src/models/mall.dto.ts`, `apps/api/src/services/mall.service.ts`, `apps/api/tests/mall.schema.test.ts`, `apps/web/src/app/core/services/mall.service.ts`, `apps/web/src/app/features/malls/{malls.module.ts,mall-list.component.ts,mall-list.component.html}`, `e2e/fixtures/mock-api.ts`, `e2e/admin-outlets.spec.ts`, and `doc/{todos,requirements,memory}.md`; added `apps/web/src/app/features/malls/mall-overview/*` and `e2e/mall-overview.spec.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:web` (4/4), `npm run test:api` (45/45 across 19 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (29/29 Playwright Chrome specs including `E2E-P08`–`P09`), 0 literal colors in `mall-overview.component.scss`, and 0 explicit TypeScript `any` in `ee633e0`.

## 2026-12-15 — MC-037 · Canonical Ordered Floor Filters & URL Sync

- **Phase & status:** Public directory Phase 4 (`MC-037` Done).
- **Decisions:** Replaced static placeholder floor labels in `ShopListComponent` (`/shops` & `/dining`) with ordered canonical `MallFloorDTO` levels loaded via `MallService.getMallOverview` (`normalizeAndSortFloors(...).floors`, with discovered outlet level merging when browsing cross-mall). Normalized URL `?floor=` values via `normalizeFloorCode`, displayed full `floorCodes` + unit on outlet cards, added header `Mall Overview` & `Reset Filters` actions, updated `e2e/store-isolation.spec.ts` (`[data-floor-code="G"]`), and added `e2e/floor-filters.spec.ts` proving multi-floor `['LG', 'L1']` single-card deduplication, exact `L1` vs `L11` matching, and reload URL persistence (`E2E-P10`).
- **Changes:** Updated `apps/web/src/app/features/shops/shop-list.component.{ts,html}`, `e2e/store-isolation.spec.ts`, and `doc/{todos,requirements,memory}.md`; added `e2e/floor-filters.spec.ts`.
- **Verification:** `npm run test:web` (4/4 pass), `npm run test:api` (45/45 across 19 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (30/30 Playwright Chrome specs passing including `E2E-P10`), 0 literal colors in `shop-list.component.scss`, and 0 explicit TypeScript `any`.
- **Blockers & next step:** Next: `MC-038` (Category descendant + `$elemMatch` audience filtering on public UI).

## 2026-12-15 — MC-038 · Taxonomy Category & `$elemMatch` Audience Filters (`P11–12`)

- **Phase & status:** Public directory Phase 4 (`MC-038` Done).
- **Decisions:** Added shared helpers (`formatAudienceLabel`, `AUDIENCE_LABELS`, `expandCategoryFilterSet`, `buildSeedCategoryList`, `flattenCategoryTree`) in `@mallcity/shared` so backend, frontend, and offline Playwright mocks share one taxonomy expansion and flattening implementation. Extended API `shop.service.ts` + `category.service.ts` to support multi-value & comma-separated category/audience queries including expanded category slugs, updated `ShopService.buildShopParams` with multi-value `HttpParams.append`, upgraded `ShopListComponent` (`/shops` & `/dining`) with live `CategoryService` hierarchy dropdown + alias resolution (`Shoes` -> `footwear`), `All`/`Men`/`Women`/`Kids` audience toggle pills, removable active filter chips, and structured offering+audience badges on outlet cards, and propagated selected category slugs from Home shortcuts. Enforced strict `$elemMatch` parity inside `e2e/fixtures/mock-api.ts` and added `e2e/category-audience-filters.spec.ts` (`E2E-P11`, `E2E-P12`).
- **Changes:** Updated `packages/shared/src/{models/category.dto.ts,utils/category.utils.ts}`, `apps/api/src/services/{category,shop}.service.ts`, `apps/api/tests/shop.schema.test.ts`, `apps/web/src/app/{core/services/shop.service.ts,features/home/home.component.{ts,html},features/shops/shop-list.component.{ts,html,scss}}`, `e2e/fixtures/mock-api.ts`, `e2e/pagination.spec.ts`, `doc/{todos,requirements,memory}.md`; added `e2e/category-audience-filters.spec.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:web` (4/4 pass), `npm run test:api` (45/45 across 19 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (32/32 Playwright Chrome specs passing including `E2E-P11` and `E2E-P12`), 0 literal colors in `shop-list.component.scss`, and 0 explicit TypeScript `any`.
- **Blockers & next step:** Next: `MC-039` (Dedicated Outlet details route, verified contact actions, offerings/hours summary, and shareable deep link).

## 2026-12-15 — MC-039 · Outlet Detail Page (`/shops/:slugOrId`), Contact Actions & Directory Share (`P13–15, P19`)

- **Phase & status:** Public directory Phase 4 (`MC-039` Done).
- **Decisions:** Extracted shared schedule formatting helpers (`formatScheduleIntervals`, `formatScheduleException`) into `@mallcity/shared/utils/hours.utils.ts` to eliminate duplication across `MallOverviewComponent` and `ShopDetailComponent`. Added lazy route `/shops/:slugOrId` (`ShopDetailComponent`) under `ShopsModule` rendering photo/fallback, brand pill, live status/closure banner, unit & zone, clickable floor pills, mall address, offerings by audience, weekly & exception/inherited hours, verification badge, `tel:` / `mailto:` / external website / Google Maps directions actions, Share link copy, 404 state, and filtered-directory return navigation (`router.url` history state fallback to mall directory). Upgraded `ShopListComponent` with directory search box (`?q=`), Share button preserving full compound query URLs across new sessions, clickable `tel:` rows (omitted when absent), image fallbacks, and links from both `/shops` and `MallOverviewComponent` `#mall-directory`. Upgraded `mock-api.ts` `/shops/:shopId` handler with visibility, `mallId`, `brand`, `openingStatus`, and `directionsUrl` parity, and added `e2e/outlet-detail-share.spec.ts` (`E2E-P13`–`P15`, `E2E-P19`).
- **Changes:** Updated `packages/shared/src/utils/hours.utils.ts`, `apps/web/src/app/core/services/shop.service.ts`, `apps/web/src/app/features/malls/mall-overview/mall-overview.component.{ts,html}`, `apps/web/src/app/features/shops/{shops.module.ts,shop-list.component.{ts,html,scss}}`, `e2e/fixtures/mock-api.ts`, and `doc/{todos,requirements,memory}.md`; added `apps/web/src/app/features/shops/shop-detail/shop-detail.component.{ts,html,scss}` and `e2e/outlet-detail-share.spec.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:web` (4/4 pass), `npm run test:api` (45/45 across 19 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (34/34 Playwright Chrome specs passing including `E2E-P13`–`P15`, `E2E-P19`), 0 literal colors in `shop-list.component.scss` & `shop-detail.component.scss`, and 0 explicit TypeScript `any`.
- **Blockers & next step:** Next: `MC-040` (City-wide brand search & branch listings across malls).

## 2026-12-15 — MC-040 · City-Wide Brand Search & Branch Locator (`P20`)

- **Phase & status:** Public directory Phase 4 (`MC-040` Done).
- **Decisions:** Enriched `listBrandBranchesInCity` (`apps/api/src/services/brand.service.ts`) with live `openingStatus` evaluation (honoring city timezone + inheritance) and `brandId: null` legacy-name fallback matching. Created lazy `BrandsModule` & `BrandSearchComponent` at `/brands` and `/brands/:brandSlug` featuring city dropdown filtering, brand search + quick brand pills, branch count announcement (`aria-live="polite"`), mall/floor/unit/status/phone/directions cards linking to outlet & mall pages, Share link copy, and empty/not-found recovery states. Updated top header `Brands` link (`/brands`) and Home (`"Compare all <Brand> branches"` / `"Branch locator"`), added offline `GET /api/v1/cit(y|ies)/:cityId/brands/:brandSlug/shops` handler + seeded brand list in `e2e/fixtures/mock-api.ts`, and added `e2e/brand-search.spec.ts` (`E2E-P20`).
- **Changes:** Updated `apps/api/src/services/brand.service.ts`, `apps/web/src/app/{app-routing.module.ts,shared/components/header/header.component.html,features/home/home.component.{ts,html}}`, `e2e/fixtures/mock-api.ts`, and `doc/{todos,requirements,memory}.md`; added `apps/web/src/app/features/brands/{brands.module.ts,brand-search/brand-search.component.{ts,html,scss}}` and `e2e/brand-search.spec.ts`.
- **Verification:** `npm run test:web` (4/4 pass), `npm run test:api` (45/45 across 19 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (35/35 Playwright Chrome specs passing including `E2E-P20`), 0 literal colors in `brand-search.component.scss`, and 0 explicit TypeScript `any`.
- **Blockers & next step:** Next: `MC-041` (Opening status, inherited vs overridden schedules, holiday exceptions, overnight spillover, and `?openNow=true` UI across outlets and malls).

## 2026-12-15 — MC-041 · Opening Hours, Schedule Inheritance & `Open now` Filters (`P16–17`)

- **Phase & status:** Public directory Phase 4 (`MC-041` Done).
- **Decisions:** Added shared `formatOpeningStatusLabel`, `mergeEffectiveWeeklySchedule`, and `mergeEffectiveExceptions` to `@mallcity/shared/utils/hours.utils.ts`, unifying opening status labels across all 5 public browse/detail views and fixing partial weekday override merging (e.g. Sunday closed override while Mon–Sat inherit from mall). Extended `MallService` & `ShopService` with optional `at` forwarding alongside `openNow=true`; added the `Open now` filter toggle pill (`[data-open-now-toggle="true"]`) & live outlet status pills on `ShopListComponent` (`/shops` & `/dining`), live outlet status pills inside `MallOverviewComponent` `#mall-directory`, and per-day `Override` / `Mall holiday` tags on `ShopDetailComponent`. Updated `e2e/fixtures/mock-api.ts` `/api/v1/shop` to compute timezone-aware `openingStatus` and enforce `openNow=true`, and added `e2e/opening-status.spec.ts` (`E2E-P16`, `E2E-P17`).
- **Changes:** Updated `packages/shared/src/utils/hours.utils.ts`, `apps/web/src/app/core/services/{mall,shop}.service.ts`, `apps/web/src/app/features/malls/{mall-list.component.ts,mall-overview/mall-overview.component.{ts,html}}`, `apps/web/src/app/features/shops/{shop-list.component.{ts,html,scss},shop-detail/shop-detail.component.{ts,html}}`, `apps/web/src/app/features/brands/brand-search/brand-search.component.ts`, `e2e/fixtures/mock-api.ts`, and `doc/{todos,requirements,memory}.md`; added `e2e/opening-status.spec.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:web` (4/4 pass), `npm run test:api` (45/45 across 19 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (37/37 Playwright Chrome specs passing including `E2E-P16` and `E2E-P17`), 0 literal colors across modified SCSS files, and 0 explicit TypeScript `any`.
- **Blockers & next step:** Next: `MC-042` (Verified Google Maps directions actions across malls & outlets, encoded coordinates, address fallback / unavailable handling).

## 2026-12-15 — MC-042 · Verified Directions Actions & Fallback Rules (`P18`)

- **Phase & status:** Public directory Phase 4 (`MC-042` Done).
- **Decisions:** Added `buildVerifiedDirectionsUrl` & `resolveMallDirectionsUrl` to `@mallcity/shared/utils/mall.utils.ts` and `directionsUrl?: string` on `ShopDTO`. Valid GeoJSON `[lng, lat]` coordinates encode `https://www.google.com/maps/dir/?api=1&destination=LAT,LNG`; missing coordinates fall back to encoded verified address only when the mall is verified (`coverage === 'verified'` or `verification.lastVerifiedAt` set), leaving unverified missing-location records `undefined`. Unified direction URL computation across `mall.service.ts`, `shop.service.ts`, `brand.service.ts`, and `e2e/fixtures/mock-api.ts`; added consistent `Directions` links and disabled `Directions unavailable` controls across `/malls` cards, `/malls/:slugOrId`, `/shops` cards, and `/shops/:slugOrId`. Added coordinate/verified-fallback/disabled tests in `apps/api/tests/mall.schema.test.ts` and `e2e/directions.spec.ts` (`E2E-P18`).
- **Changes:** Updated `packages/shared/src/{models/shop.dto.ts,utils/mall.utils.ts}`, `apps/api/src/services/{mall,shop,brand}.service.ts`, `apps/api/tests/mall.schema.test.ts`, `apps/web/src/app/features/{malls/{mall-list.component.{ts,html},mall-overview/mall-overview.component.{ts,html}},shops/{shop-list.component.{ts,html,scss},shop-detail/shop-detail.component.{ts,html}}}`, `e2e/fixtures/mock-api.ts`, and `doc/{todos,requirements,memory}.md`; added `e2e/directions.spec.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:web` (4/4 pass), `npm run test:api` (45/45 across 19 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (38/38 Playwright Chrome specs passing including `E2E-P18`), 0 literal colors in modified SCSS, and 0 explicit TypeScript `any`.
- **Blockers & next step:** Next: `MC-059` (Unified shopping intent search `GET /api/v1/search`, city/taxonomy/brand/audience/floor intent parsing, ranked mall scoring, coverage separation, and Home/Search integration).

## 2026-12-15 — MC-059 · Shopping Intent Ranked Search (`P21`)

- **Phase & status:** Public directory Phase 4 (`MC-059` Done).
- **Decisions:** Built shared natural-language intent parser and mall ranker (`packages/shared/src/{models/search.dto.ts,utils/intent-search.utils.ts}`) parsing city aliases, longest-phrase category names/synonyms, audience phrases (`children's shoes` -> `KIDS` + `footwear`), multi-brand queries (`Nike, Adidas and Puma`), `openNow`, and floor hints while strictly separating matched malls (descending outlet/brand counts), verified zero-match malls (`VERIFIED_ZERO`), and partial/unverified malls (`UNVERIFIED_ZERO`) with single-count multi-floor outlet deduplication and strict city isolation. Added `GET /api/v1/search` (`search.{validator,service,controller,router}.ts`), Angular `SearchService`, lazy `SearchModule` (`IntentSearchComponent` at `/search`) with editable parsed intent chips, ambiguity/unavailable-city recovery, and category/audience/brand carry-over into `/shops`, plus header `Search` nav link and Home question routing (`isShoppingIntentQuestion`). Added `GET /api/v1/search` parity to `mock-api.ts`, `apps/api/tests/intent-search.test.ts`, and `e2e/shopping-intent-search.spec.ts` (`E2E-P21`).
- **Changes:** Updated `packages/shared/src/index.ts`, `apps/api/src/routers/index.ts`, `apps/web/src/app/{app-routing.module.ts,constant/app.constant.ts,shared/components/header/header.component.html,features/home/home.component.{ts,html}}`, `e2e/fixtures/mock-api.ts`, and `doc/{todos,requirements,memory}.md`; added `packages/shared/src/{models/search.dto.ts,utils/intent-search.utils.ts}`, `apps/api/src/{validators/search.validator.ts,services/search.service.ts,controllers/search.controller.ts,routers/search.router.ts}`, `apps/api/tests/intent-search.test.ts`, `apps/web/src/app/{core/services/search.service.ts,features/search/*}`, and `e2e/shopping-intent-search.spec.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:web` (4/4 pass), `npm run test:api` (48/48 across 20 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (39/39 Playwright Chrome specs passing including `E2E-P21`), 0 literal colors in `intent-search.component.scss`, and 0 explicit TypeScript `any`.
- **Blockers & next step:** Next: `MC-043` (Approved responsive layouts across remaining screens, global literal-color audit, and disabled-by-default AdSlotComponent placements).

## 2026-12-15 — MC-043 · Responsive Layouts, Theme Variable Audit & Disabled Ad Slots (`Q01–03`)

- **Phase & status:** Public directory & layout Phase 4 (`MC-043` Done).
- **Decisions:** Added ad-slot CSS custom properties to `_theme.scss` and implemented disabled-by-default `AdSlotConfigService` + reusable `AdSlotComponent` (`top-banner`, `left-sidebar`, `right-sidebar`, `in-feed`, `sponsored-mall`, `sponsored-shop`) using `:host.is-hidden-slot` (`display: none`) so disabled placements reserve zero layout space and `.main-content` fills 100% width cleanly. Enabled preview slots (`?adSlots=preview`) show explicit `Sponsored` paid labels and pre-reserved dimensions while hiding sidebars on phone/tablet (`<= 1240px`). Added touch-friendly mobile hamburger navigation in `HeaderComponent`, applied `min(100%, ...)` responsive field guards across `brand-search`, `intent-search`, and `admin/{activity,brands,categories,import}`, verified zero component-local hex/rgb literal colors across all stylesheets under `apps/web/src/app`, and added `e2e/layout-ads-theme.spec.ts` (`E2E-Q01`–`E2E-Q03`).
- **Changes:** Updated `apps/web/src/_theme.scss`, `apps/web/src/app/{app.component.{ts,html,scss},shared/shared.module.ts,shared/components/header/header.component.{html,scss},features/malls/mall-list.component.html,features/shops/shop-list.component.html,features/brands/brand-search/brand-search.component.scss,features/search/intent-search/intent-search.component.scss,features/admin/components/{activity,brands,categories,import}/*.scss}`, and `doc/{todos,requirements,memory}.md`; added `apps/web/src/app/core/services/ad-slot-config.service.ts`, `apps/web/src/app/shared/components/ad-slot/*`, and `e2e/layout-ads-theme.spec.ts`.
- **Verification:** `npm run test:web` (4/4 pass), `npm run test:api` (48/48 across 20 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (42/42 Playwright Chrome specs passing including `E2E-Q01`, `E2E-Q02`, `E2E-Q03`), 0 component literal hex/rgb colors, and 0 explicit TypeScript `any`.
- **Blockers & next step:** Next: `MC-044` (Canonical public URLs, dynamic SEO titles/meta/OpenGraph, canonical links, breadcrumbs, XML sitemap, robots directives, and valid JSON-LD structured data).

## 2026-12-15 — MC-044 · SEO, Canonical URLs, SSR HTML, Breadcrumbs, Sitemap & JSON-LD (`Q04`)

- **Phase & status:** Public discovery & technical SEO Phase 4 (`MC-044` Done).
- **Decisions:** Added pure canonical path, XML sitemap, `BreadcrumbList`, `ShoppingCenter`, and `Store`/`Restaurant` JSON-LD builders in `@mallcity/shared` (`seo.utils.ts`), enforcing duplicate-city region disambiguation (`/:country/:state/:citySlug`), verified-only structured data (no synthetic ratings/reviews), and clean XML deduplication. Built Express SEO middleware (`seo.{service,controller,router}.ts` mounted before `app.get('/')` health check while keeping JSON API `/api/*` and default JSON health responses intact) serving `/robots.txt`, live `/sitemap.xml` (omitting `DRAFT`/`ARCHIVED`/`PERMANENTLY_CLOSED`/empty category & brand routes and updating immediately upon archival), `301` alias/legacy redirects (`/gurgaon/* -> /gurugram/*`, `/core/mallslist -> /malls`, `/core/shopslist -> /shops`, `/auth -> /login`), `410 Gone` / `404` lifecycle HTTP responses, and full JS-disabled SSR HTML. Built Angular `SeoService`, theme-tokenized `<app-breadcrumbs>`, lazy `CanonicalModule` (`canonicalRouteMatcher` preserving eager script budgets and `/does-not-exist-anywhere -> /` redirect), and wired dynamic `<title>`, meta description, `index`/`noindex` directives, OpenGraph/Twitter tags, canonical links, and JSON-LD across all public and utility/admin views.
- **Changes:** Added `packages/shared/src/utils/seo.utils.ts`, `apps/api/src/{services,controllers,routers}/seo.*.ts`, `apps/api/tests/seo.test.ts`, `apps/web/src/app/core/services/seo.service.ts`, `apps/web/src/app/shared/components/breadcrumbs/*`, `apps/web/src/app/features/canonical/*`, and `e2e/seo.spec.ts`; updated `packages/shared/src/index.ts`, `apps/api/src/app.ts`, `apps/web/src/app/{app-routing.module.ts,shared/shared.module.ts,features/{home,malls,shops,brands,search,auth,admin}/**}`, and `doc/{todos,requirements,memory}.md`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:web` (4/4 pass), `npm run test:api` (50/50 across 21 suites including `MC-044` SSR/HTTP/sitemap tests), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (43/43 Playwright Chrome specs passing including `e2e/seo.spec.ts`), 0 component literal hex/rgb colors, and 0 explicit TypeScript `any`.
- **Blockers & next step:** Next: `MC-009` (Synchronize architecture documentation), followed by Release Phase 5 (`MC-064`, `MC-066`, `MC-007`).

## 2026-12-15 — MC-009 · Synchronize Architecture Documentation

- **Phase & status:** Documentation synchronization (`MC-009` Done).
- **Decisions:** Rewrote `doc/architecture.md` against the current codebase so the monorepo directory map (`packages/shared`, `apps/api`, `apps/web`, `e2e`, `.github/workflows/ci.yml`), Angular lazy routes + `canonicalRouteMatcher`, Express `/api/v1/*` + SEO SSR router, step-by-step city selection trace (Angular -> NgRx -> `CityService`/`MallService` -> Express -> `CityModel`/`MallModel` -> MongoDB), RBAC/validation/theme/ad-slot standards, and Release Phase 5 storage/deployment notes match actual source files with zero broken path references.
- **Changes:** Updated `doc/architecture.md`, `doc/todos.md` (`MC-009` Done), and `doc/memory.md`.
- **Verification:** Verified all referenced source paths in `doc/architecture.md` exist on disk; `npm run test:web` (4/4), `npm run test:api` (50/50), and `npm run build` remain green (doc-only update).
- **Blockers & next step:** Next: Release Phase 5 (`MC-064` Operations and analytics, `MC-066` Sessions and authorization, `MC-007` Image object storage).

## 2026-12-15 — MC-064 · Operations, Readiness, Resilience & Accessibility (`Q05–06`)

- **Phase & status:** Release Phase 5 (`MC-064` Done).
- **Decisions:** Added `AnalyticsEventInputDTO` and `OperationalMetricsDTO` contracts to `@mallcity/shared` enforcing strictly structured analytics payloads without raw search text or PII. Added Express `observabilityMiddleware` (`x-request-id` correlation propagation + bounded sliding-window HTTP status/p95 latency tracking), `GET /api/v1/health/ready` inspecting `mongoose.connection.readyState` (`200 ready` / `503 degraded`), `POST /api/v1/logs/events` (`validate(analyticsEventSchema)` rejecting unknown/PII keys), and admin-only `GET /api/v1/admin/metrics`. On Angular, registered global `GlobalErrorHandler`, added `AnalyticsService` sending non-blocking sanitized telemetry beacons on city selection and verified views, added `#main-content` skip-to-content link & `@media (prefers-reduced-motion: reduce)` CSS support, and surfaced a compact `Operations & Telemetry` panel inside `DashboardComponent`. Added `apps/api/tests/ops.analytics.test.ts` and `e2e/resilience-a11y.spec.ts` (`E2E-Q05`, `E2E-Q06`).
- **Changes:** Updated `packages/shared/src/models/admin.dto.ts`, `apps/api/src/{app.ts,controllers/{admin-ops,health,log}.controller.ts,routers/{admin-ops,health,log}.router.ts,validators/log.validator.ts}`, `apps/web/src/{styles.scss,app/{app.component.{html,scss},app.module.ts,core/services/admin-ops.service.ts,features/{home/home.component.ts,malls/mall-overview/mall-overview.component.ts,shops/shop-detail/shop-detail.component.ts,admin/components/dashboard/dashboard.component.{ts,html}}}}`, `e2e/fixtures/mock-api.ts`, and `doc/{todos,requirements,memory}.md`; added `apps/api/src/{middlewares/observability.middleware.ts,services/metrics.service.ts}`, `apps/api/tests/ops.analytics.test.ts`, `apps/web/src/app/core/services/{analytics.service.ts,global-error.handler.ts}`, and `e2e/resilience-a11y.spec.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:web` (4/4 pass), `npm run test:api` (51/51 across 22 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (45/45 Playwright Chrome specs passing including `E2E-Q05` and `E2E-Q06`), 0 explicit `any`, and 0 component literal hex/rgb colors.
- **Blockers & next step:** Next: `MC-066` (Sessions, HTTP-only cookie/refresh token lifecycle, expired token `401` standardization, CSRF/CORS origin checks, and authorization hardening).

## 2026-12-15 — MC-066 · Sessions, 401 Standardization & Cookie Rotation Hardening (`P26`, `A01–02`, `Q09`)

- **Phase & status:** Release Phase 5 (`MC-066` Done).
- **Decisions:** Standardized missing, malformed, expired, refresh-type, and revoked JWT rejections in `verifyToken` to HTTP `401 Unauthorized` (while keeping role checks at `403 Forbidden`) per ADR 007. Added `tokenVersion` on `UserModel`, `jti` + `tokenType` claims on `JwtPayload`, `session.service.ts` revocation + trusted-origin validation (`requireTrustedOrigin`), `trust proxy = 1` in `app.ts`, `HttpOnly; SameSite=Lax` `mc_refresh` cookies issued on login/signup, `POST /api/v1/auth/refresh` (with immediate old-refresh rotation & replay rejection), and `POST /api/v1/auth/logout` (revoking `jti`s and incrementing `tokenVersion`). On Angular, purged stale `currentUser` on startup whenever tokens are missing or expired, added `refreshSession()` + silent `401` retry/redirect in `AuthInterceptor`, updated `RoleGuard` to check `isAuthenticated()`, and updated `logout()` to call `POST /api/v1/auth/logout`. Audited all mutating routers confirming 100% enforce `verifyToken` + `requireRole('admin')`.
- **Changes:** Updated `packages/shared/src/auth/auth.dto.ts`, `apps/api/src/{app.ts,configs/env.config.ts,models/user.model.ts,middlewares/auth.middleware.ts,services/auth.service.ts,controllers/auth.controller.ts,routers/auth.router.ts}`, `apps/api/tests/auth.lifecycle.test.ts`, `apps/web/src/app/core/{services/auth.service.ts,interceptors/auth.interceptor.ts,guards/role.guard.ts}`, `e2e/fixtures/mock-api.ts`, `e2e/session-lifecycle.spec.ts`, and `doc/{todos,requirements,memory}.md`; added `apps/api/src/services/session.service.ts`.
- **Verification:** `npm --workspace=@mallcity/shared run build`, `npm run test:web` (4/4 pass), `npm run test:api` (52/52 across 22 suites), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (45/45 Playwright Chrome specs passing), 0 explicit `any`, and 0 component literal hex/rgb colors.
- **Blockers & next step:** Next: `MC-007` (Object storage interface with local development + cloud adapters, transactional image cleanup, legacy URL fallback, and final Release verification).

## 2026-12-15 — MC-007 · Pluggable Object Storage, Rollback & Release Completion

- **Phase & status:** Release Phase 5 (`MC-007` Done — all V1 & release tasks complete).
- **Decisions:** Added configurable storage settings (`STORAGE_PROVIDER`, `STORAGE_LOCAL_DIR`, `STORAGE_PUBLIC_BASE_URL`, S3-compatible endpoint/bucket/region/keys) in `env.config.ts` and `.env.example`, and built `storage.service.ts` defining `ObjectStorageAdapter`, `LocalDiskStorageAdapter` (atomic `.tmp` + rename writes with path traversal validation), and zero-dependency AWS SigV4 `S3CompatibleStorageAdapter` (supporting S3/R2/MinIO `PUT`/`HEAD`/`DELETE` with failure cleanup). Updated Multer staging (`upload.middleware.ts`) to stage uploads in OS temp storage while keeping `MC-003` Joi failure unlinking intact, updated `mall.controller.ts` and `shop.controller.ts` (`createMall`, `updateMall`, `createShop`, `updateShop`) to call `persistUploadedImage` + `rollbackUploadedImage` on downstream DB errors (leaving zero orphaned objects), retained `/uploads` Express static serving + fallback in `app.ts` for legacy image URLs across restarts, and created `migrateLegacyMedia`/`rollbackMigratedMedia` (`scripts/migrate-media.ts`, `migrate:media`). Verified via `apps/api/tests/storage.mc007.test.ts` and full monorepo release regression run.
- **Changes:** Updated `apps/api/{package.json,.env.example,src/{app.ts,configs/env.config.ts,controllers/{mall,shop}.controller.ts,middlewares/upload.middleware.ts}}` and `doc/{todos,requirements,architecture,memory}.md`; added `apps/api/src/{services/storage.service.ts,scripts/migrate-media.ts}` and `apps/api/tests/storage.mc007.test.ts`.
- **Verification:** `npm run test:web` (4/4 pass), `npm run test:api` (55/55 across 23 suites including `MC-007` adapter/rollback/migration tests), `npm run build` (`build:api` + `build:web`), `npm run test:e2e` (45/45 Playwright Chromium specs passing), 0 explicit `any`, and 0 component literal hex/rgb colors.
- **Blockers & next step:** All active V1 and Release Phase 5 tasks completed on `feature/architecture-improvements` (only deferred V2+ backlog items `MC-045`–`MC-058` remain).

## 2026-12-13 — MC-070 · API startup

Reproduced missing @mallcity/shared/dist/index.js with dependencies installed. The earlier smoke test used a manual shared build first. Root API scripts now invoke build:shared automatically. Verified dev:api rebuilt missing output and returned healthy on port 5000 against disposable MongoDB. Updated the root README with setup and troubleshooting. This fixes the reproduced failure. User environment details remain unconfirmed.

### MC-070 follow-up — Atlas DNS

The reported Windows failure was querySrv ENOTFOUND, separate from shared compilation. Two public resolvers returned NXDOMAIN for the supplied SRV record. Documented Atlas URI, local MongoDB and shell precedence checks. The user's external Atlas configuration remains unverified. Do not log database connection strings.

## 2026-12-13 — MC-071 · Admin sign-in

Reproduced a login 401 being treated as session expiry. Excluded the login request from that redirect, added persistent form feedback and documented check:admin. Verified retry, dashboard reload and logout with Chromium and disposable MongoDB. The user's Atlas account was neither read nor changed.
