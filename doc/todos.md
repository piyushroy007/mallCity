# MallCity task tracker

Use this file for ongoing work across the repository. Follow the delivery sequence below. Reorder the queue when priorities change. Keep IDs stable.

## Workflow

- Change **To do** to **In progress** when implementation starts. Keep one task active at a time.
- For **Blocked**, record the obstacle and the next action in the history. Resume when resolved.
- Mark **Done** after checking the completion criteria. Record the test result and a commit or PR link when available. Keep completed entries.
- Update this file alongside each change. For new work, copy the template below and assign the next unused ID.

## Product delivery sequence

1. Planning and relationship review complete (MC-060, MC-015, MC-006). Proceed to schema foundation starting with MC-016.
2. Foundation — MC-016–023 and MC-061. Integrate MC-002–004 and MC-010. No production backfill required. Rehearse changes on isolated fixtures.
3. Admin — MC-024–033, MC-062–063 and MC-065. Verify one complete mall before scaling.
4. Public directory — MC-034–044 and MC-059. Integrate MC-001, MC-005 and MC-008 with MC-067. Keep MC-009 current.
5. Release — MC-007, MC-064, MC-066 and regression suite. Schedule MC-045–058 separately after pilot review.

Each row addresses the gap in [requirements](requirements.md) or [expansion](future.md). Use the linked IDs for [acceptance cases](e2e.md). For schema tasks verify [model](database.md) and [API](api.md) with fixtures. Update these files and [memory](memory.md) alongside each change. MC-014 covers documentation only.

| ID | Deliverable | Requirement or dependency | Status |
|---|---|---|---|
| MC-014 | Product scope and test plan | All | Done |
| MC-015 | Model and relationship review | MC-006 | Done |
| MC-016 | City schema | P02–03 | Done |
| MC-017 | Mall schema | P06–08 | Done |
| MC-018 | Categories | P11–12 | Done |
| MC-019 | Brands | P20 | Done |
| MC-020 | Shop model | A13–14 | Done |
| MC-021 | Hours model | P16–17 | Done |
| MC-022 | Shared DTOs | MC-010 | Done |
| MC-023 | Gurgaon fixtures | Q07 | Done |
| MC-024 | City management | A03–05 | Done |
| MC-025 | Mall management | A06–10 | Done |
| MC-026 | Floor management | A18 | Done |
| MC-027 | Category management | A17 | Done |
| MC-028 | Brand management | A23 | Done |
| MC-029 | Edit and move outlets | A11–13, A15, A26 | Done |
| MC-030 | Archive and restore | A14 | Done |
| MC-031 | Temporary closure | A21 | Done |
| MC-032 | Audit log | A22 | Done |
| MC-033 | Excel and CSV import | A20 | Done |
| MC-034 | Home and autocomplete | P01–03, P23 | Done |
| MC-035 | Mall discovery | P04–07, P24 | Done |
| MC-036 | Mall page | P08–09 | Done |
| MC-037 | Floor filters | P10 | Done |
| MC-038 | Category and audience filters | P11–12 | Done |
| MC-039 | Outlet details and share | P13–15, P19 | Done |
| MC-040 | Brand search | P20 | Done |
| MC-041 | Opening status | P16–17 | Done |
| MC-042 | Directions | P18 | Done |
| MC-043 | Approved responsive layout and ad slots | Q01–03 | Done |
| MC-044 | SEO | Q04 | Done |
| MC-045 | Favorites | F02 | Deferred |
| MC-046 | Nearby malls | F01 | Deferred |
| MC-047 | Trip planning and comparison | F08 | Deferred |
| MC-048 | Corrections | F09 | Deferred |
| MC-049 | Mall managers | F06 | Deferred |
| MC-050 | Store managers | F06 | Deferred |
| MC-051 | Moderated reviews | F03 | Deferred |
| MC-052 | Offers and events | F07 | Deferred |
| MC-053 | Monetization | F12 | Deferred |
| MC-054 | Languages and PWA | F11 | Deferred |
| MC-055 | Indoor maps | F10 | Deferred |
| MC-056 | Venue types and facilities | F04–05 | Deferred |
| MC-057 | International rollout | F13 | Deferred |
| MC-058 | Maps and live refresh | F14 | Deferred |
| MC-059 | Shopping intent search | P21 | Done |
| MC-060 | UI samples and approval | Q01–03 | Done |
| MC-061 | Playwright and CI | Q07 | Done |
| MC-062 | Dashboard, hours and draft workflow | A19, A24–25 | Done |
| MC-063 | Gurgaon verification and onboarding | P25 | Done |
| MC-064 | Operations and analytics | Q05–06 | Done |
| MC-065 | Dining and cuisine | P22 | Done |
| MC-066 | Sessions and authorization | P26, A01–02, Q09 | Done |
| MC-067 | Server pagination adoption | A16, Q08 | Done |
| MC-068 | Customizable homepage, header mode and city brand shortcuts | P20, P23, Q01–02 | Done |

### MC-069 · Verify developer commands

**Status** — Done

**Problem** — Fresh installs lacked shared compilation instructions and two command lists could drift.

**Proposed solution** — Maintain the root README as the command reference and record the update rule in memory.

**Done when** — Verify a clean install, seed, both servers and build on a disposable setup.

## High priority

### MC-001 · Separate NgRx feature states

**Status** — Done

**Problem** — City, mall and shop requests share one loading flag and error field in `apps/web/src/app/shared/store`. One response can clear another request's loading indicator.

**Proposed solution** — Move actions, reducers, effects and selectors into separate city, mall and shop folders. Register each slice once. Migrate public and admin selectors one resource at a time.

**Done when** — Tests show overlapping requests and failures stay isolated. City selection, mall browsing and shop filtering still work.

### MC-002 · Extract API services

**Status** — Done

**Problem** — Controllers build database filters and call Mongoose directly, tying catalog rules to Express.

**Proposed solution** — Extract typed functions under `apps/api/src/services`, starting with mall listing and creation. Follow with shops and cities. Keep HTTP parsing and response formatting in controllers.

**Done when** — Service tests cover filtering and creation without Express. API tests confirm existing response bodies and status codes.

### MC-003 · Standardize request validation

**Status** — Done

**Problem** — City writes use validation middleware, while mall and shop creation pass request fields directly to models.

**Proposed solution** — Inventory body, query, file and path inputs across catalog, auth and log routes. Extend the existing validator pattern with explicit allowed fields and consistent errors. Clean up uploaded files if validation fails.

**Done when** — Valid requests still work. Invalid inputs return consistent 4xx responses without database writes or leftover files.

### MC-004 · Review JWT storage and session lifecycle

**Status** — Done

**Problem** — AuthService persists bearer tokens in localStorage, where page scripts can read them. Session behavior needs a documented policy.

**Proposed solution** — Trace login, reload, expiry and logout. Compare the current approach with secure HttpOnly cookies and in-memory access tokens. Document deployment constraints, CSRF protection, revocation and migration tradeoffs in `doc.md`.

**Done when** — The decision includes lifecycle tests for reload, expiry, logout and admin access. Track any required implementation changes as linked follow-up tasks.

## Medium priority

### MC-005 · Lazy-load Angular routes

**Status** — Done

**Problem** — `app-routing.module.ts` imports every feature up front, including the admin console.

**Proposed solution** — Keep home eager. Move admin first, then auth and catalog screens into lazy feature modules. Preserve guards, query parameters, redirects and shared NgRx registrations.

**Done when** — A production build emits separate chunks. The home page skips admin code and direct links, redirects and protected routes work.

### MC-006 · Standardize database relationships

**Status** — Done

**Problem** — Names, city codes and IDs coexist across records. Renames can leave stale relationships.

**Proposed solution** — Choose canonical city and mall keys, align DTOs and indexes, and document any retained display fields. Dry-run an idempotent backfill, report ambiguous matches and prepare rollback before switching reads.

**Done when** — A migration rehearsal preserves record counts, flags unresolved links and verifies that renaming a city or mall preserves its children.

### MC-007 · Move images to object storage

**Status** — Done

**Problem** — Local `/uploads` files may disappear during redeployment or be unavailable on other API instances.

**Proposed solution** — Introduce a storage interface with local development and cloud adapters. Select a provider based on cost and deployment needs. Copy existing images, verify them and retain legacy URLs during migration.

**Done when** — Old and new images load across instances after restart. Failed writes leave no orphaned objects and rollback is tested.

### MC-008 · Paginate growing lists on the server

**Status** — Done

**Problem** — Mall and shop endpoints return every match. Client-side pagination still transfers the full dataset.

**Proposed solution** — Add validated, bounded page sizes and stable sorting by name and ID. Apply filters before paging. Introduce a shared paged response with totals, preserving existing array responses during rollout. Migrate admin lists first, then public views.

**Done when** — Tests cover duplicate names, empty and final pages, filter changes and legacy clients. Changing a filter resets the UI to page one.

### MC-009 · Synchronize architecture documentation

**Status** — Done

**Problem** — [architecture.md](architecture.md) references `app.routes.ts` and `app/store`. The current paths are `app-routing.module.ts` and `app/shared/store`.

**Proposed solution** — Check the directory map, route table, state flow, authentication and storage against the source. Update affected sections alongside future changes.

**Done when** — Referenced paths resolve and a reader can trace a city selection through Angular, Express and MongoDB using the documented files.

## Low priority

### MC-010 · Reduce TypeScript any usage

**Status** — Done

**Problem** — Untyped controller filters and responses such as `Observable<any>` in MallService hide contract mismatches.

**Proposed solution** — Inventory explicit any usage. Start with shared response DTOs and typed Mongoose filters. Narrow unknown input at runtime and replace remaining cases incrementally.

**Done when** — Both workspaces build, the before and after counts are recorded, and remaining exceptions have documented reasons. (Before: 42 explicit `any` occurrences across `packages/shared`, `apps/api`, and `apps/web`; After: 0.)

### MC-011 · Organize project documentation

**Status** — Done

**Problem** — Guides were scattered across the root and Cursor folder, with links tied to a local Windows checkout.

**Proposed solution** — Keep the guides under `doc/` and preserve entry points for GitHub and Cursor.

**Done when** — All ten source documents are under `doc/` and relative links resolve.

### MC-012 · Flatten the documentation folder

**Status** — Done

**Problem** — Two architecture guides mixed the current layout with proposed changes.

**Proposed solution** — Merge the guides, move the design system and rules into `doc/`, and remove the Cursor shortcuts.

**Done when** — One architecture guide remains, all nine documents sit directly in `doc/`, and the links resolve.

### MC-013 · Consolidate the README

**Status** — Done

**Problem** — Project navigation and setup instructions lived in separate READMEs.

**Proposed solution** — Keep both in the root README and update links from the guides.

**Done when** — Git tracks one README and all local Markdown links resolve.

## History

| Date | Task | Status | Notes |
| --- | --- | --- | --- |
| 2026-12-13 | MC-001 through MC-010 | To do | Created the initial backlog from the architecture review of master at 61b31d2. |
| 2026-12-13 | MC-011 | Done | Checked document count, relative links and Cursor paths. |
| 2026-12-13 | MC-012 | Done | Verified the flat layout, file names and relative links. |
| 2026-12-13 | MC-013 | Done | Verified the root README and local links. |
| 2026-12-13 | MC-014 | Done | Recorded scope, expansion, model, API and regression plan. Checked links and case IDs. |
| 2026-12-13 | MC-060 | In progress | [Design sample](mc060.html) ready for review. Approval pending. |
| 2026-12-13 | MC-060 | Done | User approved Concept 1. |
| 2026-12-13 | MC-068 | Done | Production build and fixture-based Chromium checks passed. |
| 2026-12-13 | MC-043 | In progress | Shared theme and homepage delivered. Other layouts and ad slots remain. |
| 2026-12-13 | MC-069 | Done | Clean checkout verified. See memory for checks and maintenance rule. |
| 2026-12-14 | MC-043 | To do | Paused after shared theme and homepage (MC-068); remaining layouts and ad slots resume after data foundation. |
| 2026-12-14 | MC-015 | Done | Audited models/DTOs and documented canonical City/Mall/Shop keys, transition rules, and indexes in [database.md](database.md). |
| 2026-12-14 | MC-006 | Done | Added canonical ObjectId refs, rename propagation, migration backfill/rollback script, and rehearsal tests in 64b1004 (3/3 pass); live mongod explain pending. |
| 2026-12-14 | MC-016 | Done | Added City displayName, aliases, slug, countryCode, timezone, GeoJSON center, isActive, city service, /api/v1/cities alias, and 5 City tests in bb4800f (8/8 test:api pass, full build pass). |
| 2026-12-14 | MC-017 | Done | Added Mall structured addressDetails, ordered unique floors[], location/directionsUrl, contact, images[], lifecycle status, verification, coverage, occupied-floor guard, overview API, and 5 Mall tests in 64e20fe (13/13 test:api pass, full build pass). |
| 2026-12-14 | MC-018 | Done | Added Category schema/taxonomy tree, AUDIENCE_CODES, cycle & retirement-reassignment guards, /api/v1/categories endpoints, and 3 Category tests in d5c9d96 (16/16 test:api pass, full build pass). |
| 2026-12-14 | MC-019 | Done | Added Brand schema, /api/v1/brands CRUD/archive/restore, GET /cities/:cityId/brands/:brandSlug/shops, and 2 Brand tests in c2f32f2 (18/18 test:api pass, full build pass). |
| 2026-12-14 | MC-020 | Done | Upgraded Shop schema (brandId, externalKey, floorCodes[], offerings[], lifecycle, no synthetic rating), $elemMatch & floor filters, detail/update/archive/restore APIs, and 2 Shop tests in 0489a2b (20/20 test:api pass, full build pass). |
| 2026-12-14 | MC-021 | Done | Added local weekday hours, overnight intervals, dated exceptions, INHERIT/OVERRIDE mode, city IANA timezone openingStatus evaluation, ?openNow=true filters, and 4 Hours tests in 0ee1514 (24/24 test:api pass, full build pass). |
| 2026-12-14 | MC-010 | Done | Eliminated all 42 explicit TypeScript `any` occurrences across `apps/api/src` (21 -> 0) and `apps/web/src` (21 -> 0) via shared DTOs, `unknown` narrowing, `Record<string, unknown>` transforms, and typed DOM `Event` handlers. |
| 2026-12-14 | MC-022 | Done | Added shared `PagedResponseDTO`, `PaginationMetaDTO`, `ApiErrorDTO`, `MutationResponseDTO`, `IndianCitiesPayloadDTO`, V2 admin DTOs (`AuditLogDTO`, `ImportPreviewResponseDTO`, `DashboardSummaryDTO`, `UnifiedSearchResponseDTO`), pagination utils, and 2 DTO tests in aa7098d (26/26 test:api pass, full build pass, 0 `any`). |
| 2026-12-14 | MC-023 | Done | Added deterministic Gurgaon + Bengaluru + Noida pilot catalog fixtures (4 cities, 7 category families, 9 brands, 6 malls, 17 outlets covering multi-floor, Shoes/Kids/L3 filters, overnight/override/holiday hours, temp closure, draft/archived, stale verification), idempotent `seed:gurgaon` script, README update (MC-069), and fixture test in a7c4557 (27/27 test:api pass, full build pass). |
| 2026-12-14 | MC-061 | Done | Installed `@playwright/test`, added `playwright.config.ts`, static SPA runner `e2e/serve-web.mjs`, fixture & live E2E smoke suite `e2e/smoke.spec.ts`, `.github/workflows/ci.yml` (MongoDB 7 seeded CI pipeline), and README update (MC-069) in 5a5c292 (4/4 local Chrome E2E smoke specs passed). |
| 2026-12-14 | MC-002 | Done | Completed thin controller extraction across remaining API routes (`auth.service.ts`, `log.service.ts`, Indian cities helpers in `city.service.ts`), verified zero direct `Model.` calls across all controllers, and added `services.mc002.test.ts` in b6aac42 (29/29 test:api pass, full build pass). |
| 2026-12-14 | MC-003 | Done | Standardized strict inner-schema Joi validation (`validate` envelope rejects unknown `body`/`query`/`params` keys), covered all remaining param/query/log routes (`ingestLogSchema`, `getCity*`, `getMallOverviewSchema`, `getShopDetailSchema`, archive/restore params), added `req.file`/`req.files` upload cleanup on failure, and added `validation.mc003.test.ts` in 1669505 (32/32 test:api pass, full build pass). |
| 2026-12-14 | MC-004 | Done | Traced login, reload, expiry, logout, and admin access; recorded ADR 007 session & token storage policy (CORS/CSRF/revocation/HttpOnly refresh + in-memory access token target and `verifyToken` 403->401 follow-up tracked in `MC-066`) in `doc.md`; added API & Playwright session lifecycle tests (`auth.lifecycle.test.ts`, `e2e/session-lifecycle.spec.ts`) in 5aafcd8 (33/33 test:api and 6/6 test:e2e pass). |
| 2026-12-14 | MC-024 | Done | Upgraded Admin City UI & NgRx `adminCities` flow with V2 fields (`countryCode`, `state`, `name`, `displayName`, `aliases`, `slug`, `cityCode`, IANA `timezone`, `isActive`), error-preserving form reset, search/status filtering, one-click activate/deactivate toggle, and `e2e/admin-cities.spec.ts` in c8c9ee3 (33/33 test:api, full build, 7/7 test:e2e pass). |
| 2026-12-14 | MC-025 | Done | Added Mall `/archive` and `/restore` APIs (`archiveMallRecord`/`restoreMallRecord`), fixed `listShops` parent mall/city visibility guard, added multipart JSON field parsing & `$hasFile` support in `validate.middleware.ts`/`mall.validator.ts`, upgraded `MallsComponent`/`MallAdminListComponent` with V2 edit, status filters, archive/restore, and `e2e/admin-malls.spec.ts` + `mall.lifecycle.test.ts` in 21c0012 (35/35 test:api, full build, 8/8 test:e2e pass). |
| 2026-12-14 | MC-026 | Done | Added Admin `FloorsComponent` (`Floors` tab + direct `Manage Floors` action per mall row) supporting numeric ordering (`LG`/`B1`/`M1`/`G`/`L1`), duplicate rejection, standard preset helper, and 409 occupied-floor error recovery; fixed `sameEntityId` matching in `app.reducers.ts`; added `e2e/admin-floors.spec.ts` in a8c7da3 (35/35 test:api, full build, 9/9 test:e2e pass). |
| 2026-12-14 | MC-027 | Done | Added Angular `CategoryService` and `CategoriesComponent` (`Categories` tab) with search, active/retired filters, parent selection, synonyms/aliases, cycle error surfacing, retire reassignment bar, restore action, and `e2e/admin-categories.spec.ts` in 73a709f (35/35 test:api, full build, 10/10 test:e2e pass). |
| 2026-12-14 | MC-028 | Done | Added Angular `BrandService` and `BrandsComponent` (`Brands` tab) with shared brand CRUD, aliases, default categories selector, logo preview/fallback, archive/restore toggle, and `e2e/admin-brands.spec.ts` in 812c5cb (35/35 test:api, full build, 11/11 test:e2e pass). |
| 2026-12-14 | MC-029 | Done | Upgraded Admin `StoresComponent` (`Stores` tab) & `StoreAdminListComponent` with multi-floor picker (`floorCodes`), shared `brandId` auto-defaults, dynamic `offerings` (`categoryId` + `MEN`/`WOMEN`/`KIDS`), `shopNumber`/`zone`/`contact` fields, outlet edit/move across malls with invalid floor pruning, status filters, `shop.validator.ts` `$hasFile` update support, and `e2e/admin-outlets.spec.ts` in 45f9587 (35/35 test:api, full build, 12/12 test:e2e pass). |
| 2026-12-14 | MC-030 | Done | Added explicit inline archive confirmation + Cancel, Restore action, and Trash/Archived filter verification across `StoreAdminListComponent` & `StoresComponent` reusing `/archive` and `/restore` APIs across outlets & malls; added `e2e/admin-archive-restore.spec.ts` verifying public visibility removal on archive and prior-status restoration for both `ACTIVE` and `DRAFT` outlets in 7cba0cc (35/35 test:api, full build, 13/13 test:e2e pass). |
| 2026-12-14 | MC-031 | Done | Added `closureReason` & `reopenAt` form controls/UI, `Temp Closed` filter pill on Malls, closure reason display, and one-click `Reopen` JSON action preserving weekly hours/inheritance across Malls & Outlets (`MallsComponent`, `MallAdminListComponent`, `StoresComponent`, `StoreAdminListComponent`); added public `Temporarily closed` badge/reason banners on `/malls` & `/shops`; added backend cleanup & hours-preservation test in `hours.schema.test.ts`; fixed Material outlined label pointer-events hit testing in `styles.scss`; added `e2e/admin-temporary-closure.spec.ts` in b3aceff (35/35 test:api, full build, 14/14 test:e2e pass). |
| 2026-12-14 | MC-032 | Done | Added `AuditLogModel`, secret-scrubbing `audit-log.service.ts` (`sanitizeAuditChanges`, `recordAuditLog`, `listAuditLogs`), `updateShopWithDiff` transition action detection (`MOVE`/`TEMP_CLOSE`/`REOPEN`/`PUBLISH`/`UPDATE`), controller audit instrumentation across City/Mall/Category/Brand/Shop mutations, admin-only `GET /api/v1/audit-logs`, Angular `AuditLogService` & `ActivityComponent` (`Activity` tab), `apps/api/tests/audit-log.test.ts`, and `e2e/admin-activity.spec.ts` in 525e763 (37/37 test:api, full build, 15/15 test:e2e pass). |
| 2026-12-14 | MC-033 | Done | Added single-mall `.csv` and `.xlsx` bulk outlet import workflow (`exceljs` dependency with verified `npm ci` lockstep): `uploadSpreadsheet` memory upload middleware, `import.service.ts` template exporter (`Outlets` + `Reference` sheets), dry-run `preview` (`CREATE`/`UPDATE`/`UNCHANGED`/`ERROR` flagging wrong-mall, unknown-floor, bad-audience, unknown-category, and malformed `hoursOverride` rows), idempotent `commit` by `(mallId, externalKey)` + `IMPORT_COMMIT` audit event; Angular `ImportService` & `ImportComponent` (`Import` tab) with error CSV export; `apps/api/tests/import.service.test.ts` and `e2e/admin-import.spec.ts` in 9c9e0d4 (38/38 test:api, full build, 16/16 test:e2e pass). |
| 2026-12-14 | MC-062 | Done | Added `GET /api/v1/admin/dashboard-summary` (`dashboard.service.ts` + `admin-ops.{controller,router}.ts`), incomplete Draft->Active publish guards on Mall and Outlet services, reusable `HoursEditorComponent` (weekly Mon–Sun schedule + dated exceptions + outlet `INHERIT`/`OVERRIDE` toggle), Admin `DashboardComponent` overview linking directly into status-filtered Malls/Stores tabs with live NgRx mutation refresh, quick `Publish` buttons on draft rows, `apps/api/tests/dashboard.draft.test.ts`, and `e2e/admin-dashboard-hours.spec.ts` in 1f842c4 (39/39 test:api, full build, 17/17 test:e2e pass). |
| 2026-12-14 | MC-063 | Done | Added explicit verification service & endpoints (`verification.service.ts`, `POST /api/v1/admin/verify/:entityType/:entityId`, `GET /api/v1/admin/verification-report`) updating `verification.{source,verifiedBy,lastVerifiedAt,reviewDueAt}` + audit log while preserving verification timestamps on routine edits; added inline `Verify` action with source input on `MallAdminListComponent` & `StoreAdminListComponent` (`Dashboard` summary sync) and public `Verified <date>` / `Unverified` badge on `/shops`; added `apps/api/tests/verification.service.test.ts` and `e2e/admin-verification.spec.ts` in 142bd8d (40/40 test:api, full build, 18/18 test:e2e pass). |
| 2026-12-14 | MC-065 | Done | Added shared `CUISINE_OPTIONS` & `formatCuisineLabel` in `packages/shared`, `cuisineIds` multi-select editor & display chips in Admin `StoresComponent`/`StoreAdminListComponent`, public `/dining` route (`ShopListComponent` presetting `food-and-beverages` descendant category filter) & header `Dining` link, live cuisine filter bar & card chips on `/dining` & `/shops`, `apps/api/tests/cuisine.dining.test.ts`, and `e2e/public-dining.spec.ts` (41/41 test:api, full build, 19/19 test:e2e pass). |
| 2026-12-14 | MC-001 | Done | Split monolithic `globalState` NgRx store into isolated `city`, `mall`, and `shop` feature slices under `apps/web/src/app/shared/store/{city,mall,shop}` with shared `entity.utils.ts`, migrated `app.module.ts` and all 9 public/admin consumers to per-slice actions/selectors (`selectCityLoading`/`selectCityError`, `selectMallLoading`/`selectMallError`, `selectShopLoading`/`selectShopError`), added `npm run test:web` + `apps/web/tests/store-isolation.test.ts` (3/3 pass), added `e2e/store-isolation.spec.ts`, and updated README (`MC-069`) in `0b0a239`. |
| 2026-12-14 | MC-005 | Done | Extracted `SharedModule` and lazy-loaded `AdminModule`, `MallsModule`, `ShopsModule`, and `AuthModule` in `app-routing.module.ts` while keeping `HomeComponent` eager and all three NgRx root slices registered; added `CanMatch` alongside `CanActivate` on `AuthGuard` and `RoleGuard`, preserved `/dining` `data`, query params, and legacy redirects (`core/mallslist`, `core/shopslist`, `auth`, `**`), and verified separate production chunks (`features-admin-admin-module` 202.23 kB + malls/shops/auth) + Home skipping admin code in `e2e/lazy-routes.spec.ts` (test:web 3/3, test:api 41/41, build pass, test:e2e 23/23). |
| 2026-12-15 | MC-008, MC-067 | Done | Added Joi-validated bounded server pagination (`page >= 1`, `1 <= limit <= 100`), server-side `q`/`status` + parent-visibility filtering before paging, and deterministic `{ name: 1, _id: 1 }` ordering across `listMallsPaged`, `listShopsPaged`, `mall.controller.ts`, and `shop.controller.ts` returning `PagedResponseDTO` when paged while preserving raw arrays for legacy unpaged callers; adopted server pagination across NgRx `mall`/`shop` slices (`getPagedMalls`, `getAdminPagedMalls`, `getPagedShops`, `getAdminPagedShops`), Admin (`MallAdminListComponent`, `StoreAdminListComponent`), and Public (`/malls`, `/shops`, `/dining`) views resetting cleanly to page 1 on filter changes; verified with `pagination.mc008.test.ts`, `store-isolation.test.ts` (4/4 test:web), `test:api` (44/44 across 19 suites), full build, and `e2e/pagination.spec.ts` (25/25 test:e2e) in `f3b26d6`. |
| 2026-12-15 | MC-034 | Done | Upgraded Home with keyboard-navigable `MatAutocomplete` city/alias (`Gurgaon`/`Gurugram`, `Bangalore`/`Bengaluru`), mall, and brand lookup; duplicate city state/country disambiguation in both city picker & inline prompt; popular city quick chips; `RecentHistoryService` (`localStorage`-backed recently visited malls & searches) with Clear history control; canonical `cityId` filtering across `MallService.getAllMalls` and `mock-api.ts`; verified zero literal colors in `home.component.scss`, 0 explicit `any`, `test:web` (4/4), `test:api` (44/44), full build, and `e2e/home-discovery.spec.ts` (27/27 test:e2e) in `d7e7c72`. |
| 2026-12-15 | MC-035 | Done | Enriched `/api/v1/malls` and `/cities/:cityId/malls` with aggregated `activeShopCount` and validated `sort=name|stores` ordering (plus updated `pagination.mc008.test.ts`, 45/45 `test:api`); upgraded `MallListComponent` (`/malls`) with result-count badge (`aria-live="polite"`), mall/locality search, `Open now` toggle, `Name (A–Z)` vs `Most Active Stores` sorting resetting to page 1, `Verified catalog`/`Partial catalog`/`Coverage unknown` badges, empty-filter vs empty-city CTAs, `CardComponent` `[meta]` slot & fallback guard, `mock-api.ts` parity, and `e2e/mall-discovery.spec.ts` (28/28 `test:e2e` pass, 0 literal colors, 0 `any`) in `6bab8d5`. |
| 2026-12-15 | MC-036 | Done | Added optional `floorCounts` (`Record<string, number>`) to `MallDTO` and computed derived per-floor outlet counts in `getMallOverview` (plus `mall.schema.test.ts` & `mock-api.ts` parity); built lazy `MallOverviewComponent` at `/malls/:slugOrId` displaying hero photo/fallback, address, active outlet count, ordered floors grid (`normalizeAndSortFloors(...).floors`) linking directly into floor-filtered stores, local weekly/exception hours + `openingStatus.label`, facilities, directions, share action, paginated mall-scoped directory preview (`E2E-P08`/`E2E-P09`), and 404/error recovery; hardened `e2e/admin-outlets.spec.ts` select clicks and added `e2e/mall-overview.spec.ts` (shared build, test:web 4/4, test:api 45/45, full build, 29/29 test:e2e, 0 literal colors, 0 `any`) in `ee633e0`. |
| 2026-12-15 | MC-037 | Done | Replaced static placeholder floor tabs on `ShopListComponent` (`/shops` & `/dining`) with dynamically ordered canonical `floorTabs` loaded from `MallService.getMallOverview` (using `normalizeAndSortFloors(...).floors` / `normalizeFloorCode`), paired with `data-floor-code` pills, multi-floor `floorCodes` display on outlet cards, header `Mall Overview` & `Reset Filters` actions, exact server `floor=` filtering + URL query sync across reloads/back (`page=1` reset), updated `e2e/store-isolation.spec.ts` (`data-floor-code="G"`), and added `e2e/floor-filters.spec.ts` (`E2E-P10`: `LG`/`L1`/`L11` isolation + multi-floor single card match; test:web 4/4, test:api 45/45 across 19 suites, full build, 30/30 test:e2e, 0 explicit `any`). |
| 2026-12-15 | MC-038 | Done | Added shared taxonomy/audience helpers (`formatAudienceLabel`, `AUDIENCE_LABELS`, `expandCategoryFilterSet`, `buildSeedCategoryList`, `flattenCategoryTree`) in `@mallcity/shared`; enabled multi-value/comma category & audience querying on API (`shop.service.ts`/`category.service.ts`) & `ShopService`; upgraded `ShopListComponent` (`/shops` & `/dining`) with hierarchy-ordered taxonomy category selector (resolving aliases like `Shoes` -> `footwear`), `All`/`Men`/`Women`/`Kids` audience pills (`AUDIENCE_CODES`), removable active filter chips, structured offering+audience card pills, and Home category-filtered mall links; updated `mock-api.ts` `$elemMatch` enforcement + `e2e/pagination.spec.ts` slug check; added `e2e/category-audience-filters.spec.ts` (`E2E-P11`/`E2E-P12`: `Shoes` parent expansion, `L3+Shoes`, `$elemMatch` excluding adult-shoe + kids-clothing `Zara` under `Shoes+Kids`, multi-category OR on reload; shared build, `test:web` 4/4, `test:api` 45/45, full build, `test:e2e` 32/32, 0 literal SCSS colors, 0 `any`). |
| 2026-12-15 | MC-039 | Done | Added shared schedule formatters (`formatScheduleIntervals`, `formatScheduleException`) in `@mallcity/shared` reused by `MallOverviewComponent` and `ShopDetailComponent`; built lazy `ShopDetailComponent` at `/shops/:slugOrId` displaying photo/fallback, brand, unit/zone, clickable mall levels, address, offerings by audience, weekly/exception & inherited hours, verification status, `tel:`/`mailto:`/website/directions/share links, 404 state, and filtered-directory return navigation; added directory `q` search form, Share button, clickable `tel:` phone links (omitting empty phone rows), card image fallbacks, and outlet detail links in `ShopListComponent` & `MallOverviewComponent`; upgraded `mock-api.ts` `/shops/:shopId` detail handler and added `e2e/outlet-detail-share.spec.ts` (`E2E-P13`/`P14`/`P15`/`P19`; shared build, `test:web` 4/4, `test:api` 45/45, full build, `test:e2e` 34/34, 0 literal SCSS colors, 0 `any`). |
| 2026-12-15 | MC-040 | Done | Added live `openingStatus` evaluation and `brandId: null` fallback matching inside `listBrandBranchesInCity` (`brand.service.ts`); built lazy `BrandsModule` & `BrandSearchComponent` (`/brands` & `/brands/:brandSlug`) with city selector, brand search/quick pills, Share action, branch count badge, mall/floor/unit/phone/status/directions cards, and empty-city isolation; wired top nav `Brands` link + Home `"Compare all <Brand> branches"` & `"Branch locator"` links; implemented offline `GET /api/v1/cit(y|ies)/:cityId/brands/:brandSlug/shops` handler in `mock-api.ts` and added `e2e/brand-search.spec.ts` (`E2E-P20`; `test:web` 4/4, `test:api` 45/45, full build, `test:e2e` 35/35, 0 literal SCSS colors, 0 `any`). |
| 2026-12-15 | MC-041 | Done | Added shared `formatOpeningStatusLabel`, `mergeEffectiveWeeklySchedule`, and `mergeEffectiveExceptions` in `@mallcity/shared` (`hours.utils.ts`), unifying status rendering and per-day override/inherited schedule merging across `MallListComponent`, `MallOverviewComponent`, `ShopListComponent`, `ShopDetailComponent`, and `BrandSearchComponent`; added `Open now` toggle pill (`?openNow=true`), optional `?at=` evaluation forwarding across `ShopService`/`MallService`/Angular views, live status pills across `/shops` & `#mall-directory`, and per-day `Override`/`Mall holiday` tags on `/shops/:slugOrId`; upgraded `mock-api.ts` `/shop` handler to evaluate timezone-aware `openingStatus` & enforce `?openNow=true`; added `e2e/opening-status.spec.ts` (`E2E-P16`, `E2E-P17` boundary & overnight tests; shared build, `test:web` 4/4, `test:api` 45/45, full build, `test:e2e` 37/37, 0 literal SCSS colors, 0 `any`). |
| 2026-12-15 | MC-042 | Done | Added `buildVerifiedDirectionsUrl` and `resolveMallDirectionsUrl` in `@mallcity/shared` (`mall.utils.ts`) prioritizing reversed GeoJSON `[lng, lat] -> destination=LAT,LNG`, falling back to encoded verified address when verified coordinates are absent, and returning `undefined` for unverified missing locations; added `directionsUrl` on `ShopDTO` and wired unified resolution across `mall.service.ts`, `shop.service.ts`, `brand.service.ts`, and `mock-api.ts`; added Google Maps `Directions` links and disabled `Directions unavailable` buttons on `/malls` cards, `/malls/:slugOrId`, `/shops` cards, and `/shops/:slugOrId`; extended `mall.schema.test.ts` and added `e2e/directions.spec.ts` (`E2E-P18`; shared build, `test:web` 4/4, `test:api` 45/45, full build, `test:e2e` 38/38, 0 literal SCSS colors, 0 `any`). |
| 2026-12-15 | MC-059 | Done | Added shared shopping intent search DTOs (`search.dto.ts`) and pure intent parser & scorer (`parseShoppingIntent`, `rankMallsForIntent` in `intent-search.utils.ts`) supporting city aliases, longest-phrase category extraction, child/men/women audience matching (`children's shoes`), multi-brand counts (`Nike, Adidas and Puma`), `openNow`, descending verified counts, distinct `VERIFIED_ZERO` vs `UNVERIFIED_ZERO` separation, and multi-floor outlet deduplication; exposed validated `GET /api/v1/search` (`search.{validator,service,controller,router}.ts`); added lazy `SearchModule` & `IntentSearchComponent` (`/search`), `SearchService`, header `Search` nav link, and Home intent-question routing preserving product filters on mall click-through; added `GET /api/v1/search` parity to `mock-api.ts`, `apps/api/tests/intent-search.test.ts` (`48/48` across 20 suites), and `e2e/shopping-intent-search.spec.ts` (`E2E-P21`: Bengaluru 15/12/8/zero/unknown + uncovered city empty state; shared build, `test:web` 4/4, `test:api` 48/48, full build, `test:e2e` 39/39, 0 literal SCSS colors, 0 `any`). |
| 2026-12-15 | MC-043 | Done | Added centralized disabled-by-default `AdSlotConfigService` and reusable `AdSlotComponent` (exported from `SharedModule`, styled strictly via `_theme.scss` variables) covering `top-banner`, desktop `left-sidebar`/`right-sidebar`, `in-feed`, `sponsored-mall`, and `sponsored-shop` with paid `Sponsored` labeling, reserved dimensions, 0px collapse when disabled, and automatic phone/tablet sidebar hiding; added accessible mobile hamburger nav menu in `HeaderComponent` and responsive `min(100%, ...)` fixes across public & admin components; audited 0 literal hex/rgb colors across all component stylesheets and added `e2e/layout-ads-theme.spec.ts` (`E2E-Q01` across 360/640/768/1024/1440px, `E2E-Q02` central theme cascade, `E2E-Q03` ad-slot toggles; `test:web` 4/4, `test:api` 48/48, full build, `test:e2e` 42/42, 0 explicit `any`). |
| 2026-12-15 | MC-044 | Done | Implemented canonical readable routes (`/:citySlug/malls`, `/:citySlug/:mallSlug`, `/:citySlug/:mallSlug/:shopSlug`, `/:citySlug/:categorySlug`, `/:citySlug/brands/:brandSlug`, `/:country/:state/:citySlug`), `301` alias/legacy redirects, `410`/`404` lifecycle HTTP codes, JS-disabled Express SSR HTML, live `/sitemap.xml` & `/robots.txt`, Angular `SeoService`, theme-tokenized `<app-breadcrumbs>`, lazy `CanonicalModule`, and verified `BreadcrumbList`/`ShoppingCenter`/`Store`/`Restaurant` JSON-LD (`apps/api/tests/seo.test.ts` + `e2e/seo.spec.ts`; `test:web` 4/4, `test:api` 50/50, build, `test:e2e` 43/43, 0 any, 0 literal colors). |
| 2026-12-15 | MC-009 | Done | Synchronized `doc/architecture.md` with actual monorepo tree (`packages/shared`, `apps/api`, `apps/web`, `e2e`), Angular lazy routes & `canonicalRouteMatcher`, Express `/api/v1/*` + SSR SEO router, step-by-step city selection trace across Angular/Express/MongoDB, RBAC/validation/theme notes; verified 46 referenced file paths resolve on disk. |
| 2026-12-15 | MC-064 | Done | Added `observabilityMiddleware` (`x-request-id` + HTTP status/p95 latency telemetry), `GET /api/v1/health/ready`, PII-free `POST /api/v1/logs/events`, admin-only `GET /api/v1/admin/metrics`, Angular `GlobalErrorHandler`, `AnalyticsService`, `#main-content` skip-to-content focus link, `prefers-reduced-motion`, and Admin Dashboard telemetry card (`apps/api/tests/ops.analytics.test.ts` + `e2e/resilience-a11y.spec.ts`; `test:web` 4/4, `test:api` 51/51, build, `test:e2e` 45/45, 0 any, 0 literal colors). |
| 2026-12-15 | MC-066 | Done | Standardized expired/invalid JWT rejections in `verifyToken` to `401 Unauthorized`, added `User.tokenVersion` + `jti`/`tokenType` claims, `HttpOnly; SameSite=Lax` refresh rotation (`POST /api/v1/auth/refresh` with trusted-origin check), immediate token revocation on `POST /api/v1/auth/logout`, `trust proxy = 1`, and Angular stale `currentUser` purge + silent `401` refresh/redirect in `AuthInterceptor` (`apps/api/tests/auth.lifecycle.test.ts` + `e2e/session-lifecycle.spec.ts`; `test:web` 4/4, `test:api` 52/52, build, `test:e2e` 45/45, 0 any, 0 literal colors). |
| 2026-12-15 | MC-007 | Done | Introduced `ObjectStorageAdapter` (`LocalDiskStorageAdapter` default + AWS SigV4 `S3CompatibleStorageAdapter`), staging uploads via temp storage (`upload.middleware.ts`), atomic persistence & transactional DB-failure rollback leaving zero orphaned objects (`mall.controller.ts`, `shop.controller.ts`), `/uploads` legacy static fallback, and `migrate:media` script (`storage.mc007.test.ts`; `test:web` 4/4, `test:api` 55/55 across 23 suites, build, `test:e2e` 45/45, 0 any, 0 literal colors). |

## Template for future tasks

Copy this block into the appropriate priority section.

```markdown
### MC-NNN · Task title

**Status** — To do

**Problem** — Describe the current behavior and its impact.

**Proposed solution** — Outline the change and any dependencies.

**Done when** — List observable outcomes and how to verify them.
```
