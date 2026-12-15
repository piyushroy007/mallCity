# MallCity Architecture

## 1. Monorepo Structure

MallCity uses an npm workspaces monorepo with a shared TypeScript contracts package, an Express + Mongoose API, a lazy-loaded Angular + NgRx frontend, and Playwright E2E coverage:

```text
mallCity/
├── .github/workflows/ci.yml             # Live CI (MongoDB 7, seed:gurgaon, API + Angular SPA, Playwright)
├── doc/                                 # Architecture, requirements, schema, API, E2E specs, decisions, todos
├── e2e/                                 # Playwright specs, fixtures (mock-api.ts, catalog-fixtures.ts), serve-web.mjs
├── package.json                         # Root workspace scripts (build, test:api, test:web, test:e2e)
├── playwright.config.ts                 # Playwright test runner configuration
├── tsconfig.base.json                   # Shared compiler baseline
│
├── packages/
│   └── shared/                          # @mallcity/shared DTOs, domain constants, and pure helpers
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── auth/                    # auth.dto.ts, roles.ts (USER_ROLES: 'admin' | 'user')
│           ├── models/                  # api, admin, brand, catalog.types, category, city, geo, hours, mall, search, shop
│           ├── utils/                   # category, city, hours, intent-search, mall, pagination, seo, slug utilities
│           └── index.ts
│
├── apps/
│   ├── api/                             # @mallcity/api (TypeScript + Express + Mongoose)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── tsconfig.test.json
│   │   ├── .env.example
│   │   ├── uploads/                     # Local Multer media directory (mall/ and shop/)
│   │   ├── tests/                       # Node test suites covering models, services, SEO SSR, validation, auth
│   │   └── src/
│   │       ├── configs/                 # database.config.ts, env.config.ts, logger.ts
│   │       ├── controllers/             # admin-ops, audit-log, auth, brand, category, city, health, import, log, mall, search, seo, shop
│   │       ├── fixtures/                # gurgaon.fixtures.ts (realistic catalog seed payload)
│   │       ├── middlewares/             # auth.middleware.ts, error.middleware.ts, upload.middleware.ts, validate.middleware.ts
│   │       ├── models/                  # audit-log, brand, category, city, common.schemas, mall, shop, user, index.ts
│   │       ├── routers/                 # index.ts (/api/v1/*) + seo.router.ts (/robots.txt, /sitemap.xml, SSR HTML)
│   │       ├── scripts/                 # migrate-relationships.ts, seed-admin.ts, seed-gurgaon.ts, sync-indexes.ts
│   │       ├── services/                # audit-log, auth, brand, catalog-relationship, category, city, dashboard, import, log, mall, relationship-migration, search, seo, shop, verification
│   │       ├── utils/                   # ApiError.ts, catchAsync.ts
│   │       ├── validators/              # Joi schemas matching each API module + common.validator.ts
│   │       ├── app.ts                   # Express middleware stack, /api mount, SEO/SSR fallback, JSON health root
│   │       └── server.ts                # Process bootstrap & HTTP listener
│   │
│   └── web/                             # @mallcity/web (Angular + NgRx + Angular Material)
│       ├── package.json
│       ├── angular.json
│       ├── tsconfig.json
│       ├── scripts/run-tests.mjs        # Store/unit test runner (npm run test:web)
│       └── src/
│           ├── _theme.scss              # Central CSS custom properties & light/dark Material themes
│           ├── _breakpoints.scss        # Shared responsive breakpoint mixins
│           ├── styles.scss              # Global stylesheet importing theme tokens
│           ├── assets/                  # Images and reference datasets
│           └── app/
│               ├── constant/app.constant.ts
│               ├── core/
│               │   ├── guards/          # auth.guard.ts, role.guard.ts
│               │   ├── interceptors/    # auth.interceptor.ts
│               │   └── services/        # ad-slot-config, admin-ops, audit-log, auth, brand, category, city, import, logger, mall, recent-history, search, seo, shop
│               ├── shared/
│               │   ├── components/      # ad-slot, breadcrumbs, card, footer, header
│               │   ├── directives/      # highlights-color, repeatitems
│               │   ├── store/           # Separate city/, mall/, shop/ NgRx feature slices + logger meta-reducer + entity.utils.ts
│               │   └── shared.module.ts
│               ├── features/
│               │   ├── home/            # Eager landing view, city alias autocomplete, category chips, intent search entry
│               │   ├── malls/           # Lazy MallsModule: /malls + /malls/:slugOrId overview
│               │   ├── shops/           # Lazy ShopsModule: /shops, /dining, + /shops/:slugOrId detail
│               │   ├── brands/          # Lazy BrandsModule: /brands + /brands/:brandSlug
│               │   ├── search/          # Lazy SearchModule: /search shopping-intent ranked mall finder
│               │   ├── canonical/       # Lazy CanonicalModule: SEO-friendly city/mall/outlet/category/brand URLs
│               │   ├── auth/            # Lazy AuthModule: /login & signup
│               │   └── admin/           # Lazy AdminModule: dashboard, cities, malls, floors, categories, brands, stores, import, hours-editor, activity
│               ├── app.component.ts
│               ├── app-routing.module.ts
│               └── Material.Module.ts
```

## 2. Routing Architecture

### Frontend (`apps/web/src/app/app-routing.module.ts`)

- `/` — Eager `HomeComponent` so initial script load stays minimal without pulling admin, shop, or search bundles.
- `/malls`, `/malls/:slugOrId` — Lazy `MallsModule` (`apps/web/src/app/features/malls/malls.module.ts`).
- `/shops`, `/shops/:slugOrId`, `/dining` — Lazy `ShopsModule` (`apps/web/src/app/features/shops/shops.module.ts`); `/dining` presets `food-and-beverages`.
- `/brands`, `/brands/:brandSlug` — Lazy `BrandsModule` (`apps/web/src/app/features/brands/brands.module.ts`).
- `/search` — Lazy `SearchModule` (`apps/web/src/app/features/search/search.module.ts`).
- `/login` — Lazy `AuthModule` (`apps/web/src/app/features/auth/auth.module.ts`).
- `/admin` — Lazy `AdminModule` (`apps/web/src/app/features/admin/admin.module.ts`) guarded by both `canMatch` and `canActivate` (`AuthGuard`, `RoleGuard`).
- Legacy aliases: `/core/mallslist` -> `/malls`, `/core/shopslist` -> `/shops`, `/auth` -> `/login`.
- Canonical SEO routes (`canonicalRouteMatcher` -> lazy `CanonicalModule`): `/:citySlug/malls`, `/:citySlug/:mallSlug`, `/:citySlug/:mallSlug/:shopSlug`, `/:citySlug/:categorySlug`, `/:citySlug/brands/:brandSlug`, and `/:country/:state/:citySlug` for disambiguated city names. Single-segment unknown routes fall through to `{ path: '**', redirectTo: '' }`.

### Backend (`apps/api/src/routers/index.ts` & `apps/api/src/routers/seo.router.ts`)

- Versioned REST API mounted at `/api/v1`:
  - `/auth` (`auth.router.ts`)
  - `/city` & `/cities` (`city.router.ts`)
  - `/mall` & `/malls` (`mall.router.ts`)
  - `/shop` & `/shops` (`shop.router.ts`)
  - `/categories` & `/category` (`category.router.ts`)
  - `/brands` & `/brand` (`brand.router.ts`)
  - `/admin` (`admin-ops.router.ts` — dashboard summary and verification metadata updates)
  - `/imports` (`import.router.ts` — CSV/XLSX template, dry-run preview, idempotent commit)
  - `/audit-logs` (`audit-log.router.ts`)
  - `/search` (`search.router.ts` — unified natural-language shopping-intent search)
  - `/logs` & `/health` (`log.router.ts`, `health.controller.ts`)
- SEO/SSR layer (`seo.router.ts` -> `seo.controller.ts` -> `seo.service.ts`) mounted on `/`:
  - Serves `/robots.txt` and live `/sitemap.xml` (omitting drafts, archived/closed entities, and empty city/category/brand routes).
  - Emits `301` redirects for city/legacy aliases (`/gurgaon/*` -> `/gurugram/*`, `/core/mallslist` -> `/malls`, `/core/shopslist` -> `/shops`, `/auth` -> `/login`), `410 Gone` for archived/permanently closed entities, `404` for drafts/missing routes, and complete JS-disabled HTML with `<link rel="canonical">`, `BreadcrumbList`, and `ShoppingCenter`/`Store`/`Restaurant` JSON-LD while passing non-HTML `GET /` requests through to the JSON health endpoint.

## 3. Request Flow & City Selection Trace

To trace a visitor selecting a city end to end across Angular, Express, and MongoDB:

1. **Initial City Load (`HomeComponent` -> MongoDB):**
   - `apps/web/src/app/features/home/home.component.ts` dispatches `getCityList()` (`apps/web/src/app/shared/store/city/city.actions.ts`).
   - `CityEffects` (`apps/web/src/app/shared/store/city/city.effects.ts`) invokes `CityService.getAllCities()` (`apps/web/src/app/core/services/city.service.ts`), calling `GET /api/v1/city`.
   - Express routes through `apps/api/src/app.ts` -> `apps/api/src/routers/index.ts` -> `apps/api/src/routers/city.router.ts` -> `validate(cityListQuerySchema)` -> `apps/api/src/controllers/city.controller.ts` -> `listCities()` (`apps/api/src/services/city.service.ts`) -> `CityModel.find(...)` (`apps/api/src/models/city.model.ts`).
   - Returned `CityDTO[]` updates the isolated `city` NgRx slice (`city.reducer.ts` / `city.selectors.ts`), populating autocomplete aliases (`Gurgaon` -> `Gurugram`, `Bangalore` -> `Bengaluru`) and duplicate city disambiguation.
2. **Navigating to City Malls (`/malls?city=...` or `/gurugram/malls`):**
   - Selecting a city routes to `/malls?city=<name>` (`MallListComponent`, `apps/web/src/app/features/malls/mall-list.component.ts`) or `/:citySlug/malls` (`CanonicalPageComponent`, `apps/web/src/app/features/canonical/canonical.component.ts`).
   - `MallListComponent` dispatches `getPagedMalls({ filters })` (`apps/web/src/app/shared/store/mall/mall.actions.ts`).
   - `MallEffects` (`mall.effects.ts`) calls `MallService.getMallsPaged()` (`apps/web/src/app/core/services/mall.service.ts`), requesting `GET /api/v1/mall?city=...&page=1&limit=12`.
   - `mall.router.ts` validates query bounds via `validate(mallListQuerySchema)` (`apps/api/src/validators/mall.validator.ts`) and delegates to `mall.controller.ts` -> `listMallsPaged()` (`apps/api/src/services/mall.service.ts`).
   - `mall.service.ts` resolves the canonical city key via `resolveCityReference()` (`apps/api/src/services/catalog-relationship.service.ts`), filters to `PUBLIC_VISIBLE_STATUSES` (`ACTIVE`, `TEMPORARILY_CLOSED`), computes active outlet counts and live opening status (`evaluateOpeningStatus` in `packages/shared/src/utils/hours.utils.ts`), applies deterministic `{ name: 1, _id: 1 }` sorting, and returns `PagedResponseDTO<MallDTO>` (`{ items, meta }`).
   - `mall.reducer.ts` updates `selectPagedMalls` and `selectPagedMallsMeta` without disturbing sibling `city` or `shop` slices.

## 4. Security, Validation, and Styling Architecture

- **RBAC (`apps/api/src/middlewares/auth.middleware.ts`):** Catalog reads (`GET /api/v1/{city,mall,shop,categories,brands,search}`) are public (excluding unpublished `DRAFT`/`ARCHIVED`/`PERMANENTLY_CLOSED` records unless an admin explicitly requests them); catalog mutations, imports, verification actions, and audit logs require `verifyToken` + `requireRole('admin')`.
- **Frontend Guards (`apps/web/src/app/core/guards/`):** `AuthGuard` and `RoleGuard` protect `/admin` at both `canMatch` and `canActivate` hooks; `AuthInterceptor` (`apps/web/src/app/core/interceptors/auth.interceptor.ts`) attaches bearer tokens; utility routes (`/search`, `/login`, `/admin`) emit `<meta name="robots" content="noindex, nofollow">` via `SeoService` (`apps/web/src/app/core/services/seo.service.ts`).
- **Input Validation (`apps/api/src/middlewares/validate.middleware.ts`):** All bodies, query strings, and params are validated with Joi schemas (`apps/api/src/validators/`), rejecting unknown fields and removing temporary Multer files when validation fails.
- **Theme & Layout Tokens (`apps/web/src/_theme.scss`):** All component stylesheets consume centralized CSS custom properties (zero component-local literal hex/rgb colors). `AdSlotConfigService` + `AdSlotComponent` default to disabled (`display: none`) until explicitly enabled.

## 5. Media Storage & Target Deployment

- **Media (`apps/api/src/services/storage.service.ts`):** Incoming multipart uploads stage via Multer (`apps/api/src/middlewares/upload.middleware.ts`) and persist through `ObjectStorageAdapter` (`LocalDiskStorageAdapter` default or AWS SigV4 `S3CompatibleStorageAdapter` selected via `STORAGE_PROVIDER`), with automatic object rollback on database failure and `migrate:media` script (`apps/api/src/scripts/migrate-media.ts`) retaining `/uploads` fallback URLs.
- **Operations & Security (`MC-064`, `MC-066`):** Express sets `trust proxy = 1`, emits `x-request-id` correlation headers, exposes `/api/v1/health/ready`, PII-free analytics ingestion (`POST /api/v1/logs/events`), and admin telemetry (`GET /api/v1/admin/metrics`), standardizes invalid/expired JWT rejections to `401 Unauthorized`, issues `HttpOnly; SameSite=Lax` refresh cookies (`POST /api/v1/auth/refresh`), and revokes active tokens (`tokenVersion` + `jti`) on `POST /api/v1/auth/logout`.
