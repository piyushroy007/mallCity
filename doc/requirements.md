# MallCity product requirements

[Delivery tasks](todos.md) · [Expansion](future.md) · [Database](database.md) · [API](api.md) · [E2E cases](e2e.md) · [Decision history](memory.md)

## 1. Vision and pilot

Help someone decide **which mall to visit, where to go inside it and when to leave home**. A guest can move from city or shopping need to a verified outlet, phone number and directions without signing in. Cover retail, restaurants, cinemas, entertainment and services across operators. An outlet listing describes what the shop carries. Inventory and stock guarantees are outside scope.

Launch in Gurgaon (Gurugram), Haryana, India. Support both names and design for international addresses and time zones. Proposed pilot targets are five verified malls, 300+ verified outlets, 20+ categories and 100+ brands. These are goals, not claims about existing records. Begin with one complete mall as a rehearsal.

| Research batch | Candidates requiring verification |
|---|---|
| First | Ambience Mall, MGF Metropolitan Mall, Sahara Mall, DLF City Centre, Ardee Mall |
| Next | DLF Mega Mall, Good Earth City Centre, WorldMark Gurgaon, Airia Mall, The Omaxe Celebration Mall |

Verify names, venue types, current operation and directory permission before publishing. Defer non-mall venues to F04. Bengaluru examples below are test scenarios for later city coverage.

## 2. Feature inventory and maintenance

Baseline from source review at `e73945a` on 2026-12-13. **Implemented** means the described capability exists in code. **Partially implemented** means only part works in code. **Missing** means no usable implementation was identified. These are independent of release scope and test results. Use **In progress** during work and **Blocked** with a reason when stalled. Keep IDs stable. When behavior changes, update this inventory, [E2E cases](e2e.md), the matching automated test, task status and [history](memory.md) in the same change. Record runtime evidence before closing work.

For source checks see [screens](../apps/web/src/app/features/), [routes](../apps/api/src/routers/), [models](../apps/api/src/models/) and [contracts](../packages/shared/src/). The baseline has public catalog reads, authenticated admin writes and JWT login. Mall and shop routers currently expose list and create only.

### Public user features

| ID | Feature | Scope | Current evidence or gap | Status |
|---|---|---|---|---|
| P01 | Home and public browsing | V1 | Landing page and public catalog routes | Implemented |
| P02 | City selection | V1 | API-backed dropdown shows state | Implemented |
| P03 | Type a city | V1 | API supports alias search (?q=Gurgaon), slug/alias check, and state/country disambiguation; Home `MatAutocomplete` matches city names/aliases/states via keyboard or search and disambiguates duplicate same-name cities by state & country (`MC-034`) | Implemented |
| P04 | Malls by city | V1 | City query filters collection | Implemented |
| P05 | Mall image and description | V1 | Mall fields and cards | Implemented |
| P06 | Mall address | V1 | Mall card shows saved address; schema syncs structured street/locality/postalCode in addressDetails | Implemented |
| P07 | Floor count | V1 | Stored count synced with ordered floors[] definitions and shown on badge | Implemented |
| P08 | Dedicated mall page | V1 | API `GET /malls/:mallId` returns overview, ordered `floors[]`, derived `activeShopCount`, and per-floor `floorCounts`; lazy `MallOverviewComponent` (`/malls/:slugOrId`) shows hero, address, hours, facilities, ordered levels with counts, share, and mall-scoped outlet directory (`MC-036`) | Implemented |
| P09 | Shops by mall | V1 | Queries by mall ID | Implemented |
| P10 | Floor filtering | V1 | API exact `floorCodes` membership filtering (`MC-020`) and `ShopListComponent` ordered canonical floor tabs (`LG`..`L11` via `MallService.getMallOverview` + `normalizeAndSortFloors`) with URL `?floor=` sync & multi-floor display implemented (`MC-037`) | Implemented |
| P11 | Category filtering | V1 | API category descendant expansion + multi-value/comma filter and `ShopListComponent` hierarchy-ordered taxonomy menu + alias resolution (`Shoes` -> `footwear`), removable chips, and Home shortcut propagation implemented (`MC-018`/`MC-020`/`MC-038`) | Implemented |
| P12 | Multiple categories and audiences | V1 | Shop `offerings[]` with per-offering `AUDIENCE_CODES`, `$elemMatch` API filtering, `ShopListComponent` multi-category & `Men`/`Women`/`Kids` audience pills + URL query sync, and per-offering audience card badges implemented (`MC-020`/`MC-038`) | Implemented |
| P13 | Shop image and description | V1 | Shop cards & `/shops/:slugOrId` display image + broken-image fallback (`assets/images/m1.jpg`) and description without hiding incomplete cards (`MC-039`) | Implemented |
| P14 | Contact number | V1 | Directory cards & `/shops/:slugOrId` render clickable `tel:` phone links when provided and omit empty phone rows cleanly (`MC-039`) | Implemented |
| P15 | Shop details and contact actions | V1 | API `GET /shops/:shopId` returns `ShopDetailResponseDTO` (`MC-020`) and lazy `ShopDetailComponent` (`/shops/:slugOrId`) displays photos, unit/zone, floors, address, offerings by audience, weekly/inherited hours, verification badge, `tel:`/`mailto:`/website/directions/share links, 404 state, and filtered-directory return navigation (`MC-039`) | Implemented |
| P16 | Opening hours | V1 | Mall/Shop weekly schedules, overnight spillover, dated exceptions, and mall inheritance evaluation/APIs (`MC-021`), shared schedule merging (`mergeEffectiveWeeklySchedule`/`mergeEffectiveExceptions`), and live weekly/holiday/override UI display across Mall Overview & Outlet Detail (`MC-036`/`MC-039`/`MC-041`) implemented | Implemented |
| P17 | Open now | V1 | Timezone-aware `openingStatus` evaluation, overnight spillover, and `?openNow=true` / `?at=` filters implemented across `/malls`, `/shops`, `/dining`, `/brands`, Mall Overview, and Outlet Detail (`MC-021`/`MC-035`/`MC-041`) | Implemented |
| P18 | Directions | V1 | Mall schema stores GeoJSON location (`[lng, lat]` -> reversed `destination=LAT,LNG`), `resolveMallDirectionsUrl` provides verified-address fallback or `undefined` when unverified, backend enriches Malls/Shops/Details/Branches cleanly, and all public mall & outlet cards/pages render `Directions` links or disabled `Directions unavailable` buttons (`MC-042`) | Implemented |
| P19 | Directory search and share | V1 | Mall overview, outlet detail, and `/shops` directory provide URL-synced text search (`?q=`), compound filter state preservation across sessions/reloads, and clipboard Share actions (`MC-036`/`MC-039`) | Implemented |
| P20 | City-wide brand search | V1 | Brand schema, `Shop.brandId`, and `GET /api/v1/cities/:cityId/brands/:brandSlug/shops` (`MC-019`/`MC-020`) plus lazy `BrandsModule` (`/brands` & `/brands/:brandSlug`), top-nav/Home branch locator links, city-isolated branch cards (mall, unit, floor, phone, status, directions), and offline E2E coverage implemented (`MC-040`) | Implemented |
| P21 | Shopping intent search | V1 | Shared `parseShoppingIntent` / `rankMallsForIntent`, `GET /api/v1/search`, lazy `SearchModule` (`/search`) with editable City/Product/Audience/Brand chips, descending verified match ranking separating `VERIFIED_ZERO` from `UNVERIFIED_ZERO` with honest unavailable-city handling, filter propagation on click-through, and `P21` Bengaluru rehearsal tests implemented (`MC-059`) | Implemented |
| P22 | Dining and entertainment | V1 | Dining (`Food and beverages` descendant taxonomy), `CUISINE_OPTIONS` / `cuisineIds` tagging in Admin `StoresComponent`, public `/dining` route & header shortcut, and cuisine chip filters across `/dining` & `/shops` implemented (MC-065) | Implemented |
| P23 | Home discovery | V1 | Search, popular city quick chips, category shortcuts, mall cards, brand buttons, and `localStorage`-persisted recently viewed malls & searches with Clear history implemented (`MC-034`) | Implemented |
| P24 | City listing controls | V1 | `/malls` provides result counts, name/locality search, `Open now` filter, sort by name or active stores (`sort=stores` + `activeShopCount`), coverage badges (`Verified`/`Partial`/`Unknown`), empty-city CTA, and retry/filter-reset controls (`MC-035`) | Implemented |
| P25 | Verification date | V1 | Admin explicit verification API/UI (`verification.service.ts`, inline Verify on Malls & Outlets) updates source/reviewer/dates without mutating on routine edits, and public outlet cards display last verification date or Unverified flag (MC-063) | Implemented |
| P26 | User authentication | V1 | Registration, login and token support | Implemented |

### Admin features

| ID | Feature | Scope | Current evidence or gap | Status |
|---|---|---|---|---|
| A01 | Admin authentication | V1 | Guarded admin route, persistent inline sign-in errors and return URL preserved on retry | Implemented |
| A02 | Role enforcement | V1 | Angular guards and API role checks | Implemented |
| A03 | Add city | V1 | Create form with V2 aliases/timezone/displayName/isActive, NgRx sync, and API | Implemented |
| A04 | Edit city | V1 | Edit mode, child sync, error-preserving form, and PUT route | Implemented |
| A05 | Activate or deactivate city | V1 | City schema, public filters, Admin table status filter, and one-click activate/deactivate toggle implemented (MC-024) | Implemented |
| A06 | Add mall | V1 | Create form and POST | Implemented |
| A07 | List malls | V1 | Admin table | Implemented |
| A08 | Edit mall | V1 | API PUT/PATCH /malls/:mallId with child shop sync and Admin Mall edit UI implemented (MC-025) | Implemented |
| A09 | Delete or restore mall | V1 | API POST /malls/:mallId/archive and /restore, parent-visibility guard across public shops/malls, and Admin archive/restore UI implemented (MC-025); dedicated Trash/Restore view also tracks in MC-030 | Implemented |
| A10 | Mall image upload | V1 | Multipart upload | Implemented |
| A11 | Add shop | V1 | Create form and POST | Implemented |
| A12 | List shops | V1 | Admin table | Implemented |
| A13 | Edit or move shop | V1 | API PUT/PATCH /shops/:shopId validates floorCodes and supports moving malls, and Admin `StoresComponent` / `StoreAdminListComponent` support editing details, floors, offerings, and moving outlets between malls (MC-020/MC-029) | Implemented |
| A14 | Delete or restore shop | V1 | API POST /shops/:shopId/archive and /restore track previousStatus and check parent visibility, and Admin `StoreAdminListComponent` / `StoresComponent` provide inline archive confirmation, Trash (`Archived`) filter, and prior-status restoration (MC-020/MC-030) | Implemented |
| A15 | Shop image upload | V1 | Multipart upload | Implemented |
| A16 | Admin search and pagination | V1 | Server-backed bounded `page`/`limit`, status pills, and text search (`getAdminPagedMalls`/`getAdminPagedShops`) with automatic reset to page 1 on filter change implemented across Malls & Outlets Admin tables (MC-008/MC-067) | Implemented |
| A17 | Category management | V1 | Category CRUD, tree, archive/reassignment, cycle validation APIs, and Admin `CategoriesComponent` UI with synonyms, cycle blocking, and safe retirement implemented (MC-018/MC-027) | Implemented |
| A18 | Floor management | V1 | Mall schema enforces ordered unique floors[], occupied-level guard blocks unsafe removal with 409 Conflict, and Admin `FloorsComponent` UI is implemented (MC-026) | Implemented |
| A19 | Timing management | V1 | Weekly schedule, overnight spillover, dated exceptions, `hoursMode` override/inherit APIs, and reusable Admin `HoursEditorComponent` across Malls & Outlets implemented (MC-021/MC-062) | Implemented |
| A20 | Bulk Excel and CSV import | V1 | Single-mall CSV/XLSX template export (`exceljs`), dry-run row validation (`CREATE`/`UPDATE`/`UNCHANGED`/`ERROR` with row error CSV export), idempotent upsert by `(mallId, externalKey)`, `IMPORT_COMMIT` audit trail, and Admin `ImportComponent` UI implemented (MC-033) | Implemented |
| A21 | Temporary closures | V1 | Mall and Shop closure status (`TEMPORARILY_CLOSED`), `closureReason`, `reopenAt`, public closure notice banners, and one-click Admin Reopen preserving weekly hours implemented across backend & Admin/Public UI (MC-031) | Implemented |
| A22 | Admin activity history | V1 | `AuditLogModel`, secret-scrubbing audit recording on City/Mall/Category/Brand/Shop mutations, admin-only `GET /api/v1/audit-logs`, and Admin `ActivityComponent` filterable history view implemented (MC-032) | Implemented |
| A23 | Brand management | V1 | Brand CRUD, Shop.brandId, defaultCategoryIds APIs, and Admin `BrandsComponent` UI with shared profile editing & archive/restore implemented (MC-019/MC-028) | Implemented |
| A24 | Dashboard overview | V1 | Admin `DashboardComponent` & `GET /api/v1/admin/dashboard-summary` showing city/mall/outlet status breakdowns and verification due counts linking directly to filtered admin lists implemented (MC-062) | Implemented |
| A25 | Draft and publish | V1 | Mall & Shop `DRAFT` lifecycle, incomplete draft publish guards, and Admin one-click `Publish` + Draft filter workflow implemented (MC-062) | Implemented |
| A26 | Offering assignment | V1 | Shop schema/API validates per-offering category+audiences and mall floorCodes, and Admin `StoresComponent` edits per-row category + MEN/WOMEN/KIDS audiences + multi-floor assignment (MC-020/MC-029) | Implemented |

### Shared release requirements

| ID | Feature | Scope | Current evidence or gap | Status |
|---|---|---|---|---|
| Q01 | Responsive redesign | V1 | Approved homepage, mobile hamburger header menu, and responsive grid/table layouts verified across 360px, 640px, 768px, 1024px, and 1440px widths with zero page overflow across all public & admin routes (`MC-068`/`MC-043`) | Implemented |
| Q02 | Theme variables | V1 | Shared CSS variables in `_theme.scss`, Material light/dark palettes, persisted dark mode, and 0 component-local literal colors verified across all Angular stylesheets & dynamic cascade (`MC-068`/`MC-043`) | Implemented |
| Q03 | Advertisement-ready layout | V1 | Centralized disabled-by-default `AdSlotConfigService` & reusable `AdSlotComponent` (`top-banner`, desktop sidebars hidden on phones, `in-feed`, `sponsored-mall`/`sponsored-shop`) with paid labels, reserved dimensions, and full-width collapse implemented (`MC-043`) | Implemented |
| Q04 | SEO and stable URLs | V1 | Canonical readable paths (`/:citySlug/malls`, `/:citySlug/:mallSlug`, `/:citySlug/:mallSlug/:shopSlug`, `/:citySlug/:categorySlug`, `/:citySlug/brands/:brandSlug`, `/:country/:state/:citySlug`), `301` alias/legacy redirects, `410`/`404` lifecycle status codes, JS-disabled SSR HTML, dynamic `/sitemap.xml` & `/robots.txt`, dynamic titles/meta/OpenGraph/canonical tags, `<app-breadcrumbs>`, and `BreadcrumbList`/`ShoppingCenter`/`Store`/`Restaurant` JSON-LD implemented and verified (`MC-044`) | Implemented |
| Q05 | Resilience and accessibility | V1 | Global `GlobalErrorHandler`, resilient transient-error recovery retries, semantic landmarks, skip-to-content keyboard focus target (`#main-content`), theme-tokenized focus states, and `@media (prefers-reduced-motion: reduce)` implemented and verified (`MC-064`) | Implemented |
| Q06 | Analytics and operations | V1 | Correlation `x-request-id` middleware, DB readiness endpoint (`GET /api/v1/health/ready`), sliding-window request/latency telemetry (`metrics.service.ts`), PII-free sanitized event ingestion (`POST /api/v1/logs/events`), and admin-only telemetry panel (`GET /api/v1/admin/metrics`) implemented (`MC-064`) | Implemented |
| Q07 | Automated E2E coverage | V1 | `@playwright/test` suite across all V1 user and admin workflows (`45` Chromium specs), offline `serve-web.mjs` API fixture runner, and live GitHub Actions CI workflow (`.github/workflows/ci.yml` with MongoDB 7 + `seed:gurgaon`) implemented and passing (`MC-061` through `MC-066`) | Implemented |
| Q08 | Server pagination | V1 | Validated bounded server pagination (`page >= 1`, `1 <= limit <= 100`) with `{ name: 1, _id: 1 }` sorting, shared `PagedResponseDTO` envelope + legacy array fallback on `/malls` and `/shops`, NgRx slice support, and Admin + Public UI adoption resetting to page 1 on filter changes implemented (MC-008/MC-067) | Implemented |
| Q09 | Validation and sessions | V1 | Strict Joi validation across routes with temp upload cleanup (`MC-003`), standardized `401 Unauthorized` JWT failures, `HttpOnly; SameSite=Lax` refresh cookie rotation with origin validation (`POST /api/v1/auth/refresh`), server-side token revocation on `POST /api/v1/auth/logout` (`tokenVersion` + `jti`), `trust proxy` configuration, and frontend stale-user purge + silent refresh interceptor (`MC-004`/`MC-066`) | Implemented |

### Future feature inventory

See [future scope and acceptance criteria](future.md). Public features include F01–03 and F07–11. Admin features include F05–07, F09 and F12.

| ID | Feature | Scope | Current evidence or gap | Status |
|---|---|---|---|---|
| F01 | Nearby malls and current location | Future | No geolocation | Missing |
| F02 | Favorites and wishlist | Future | Notification only | Partially implemented |
| F03 | Moderated ratings and reviews | Future | Default 4.5 is synthetic | Missing |
| F04 | Venue expansion | Future | Mall-only directory | Missing |
| F05 | Facilities and travel | Future | No structured facilities | Missing |
| F06 | Scoped management | Future | Global admin and user roles | Missing |
| F07 | Offers, sales and events | Future | No campaigns | Missing |
| F08 | Compare malls and plan a trip | Future | No saved itinerary | Missing |
| F09 | Incorrect information reports | Future | No moderation queue | Missing |
| F10 | Indoor maps and wayfinding | Future | External directions planned | Missing |
| F11 | Languages and installable web app | Future | No localization or offline plan implemented | Missing |
| F12 | Advertising and subscriptions | Future | Layout reserved in V1 plan | Missing |
| F13 | Geographic expansion | Future | India-first pilot | Missing |
| F14 | Embedded maps and live updates | Future | No embedded map or push updates | Missing |

## 3. Public pages and navigation

```text
Home → city → mall → overview / stores / dining → outlet → call or directions
     → product or brand search → matching malls → filtered stores
     → optional login → account
```

| Screen | Content and interactions |
|---|---|
| Home | Header with logo, login and signup. Lead with “Discover malls near you”, searchable city suggestions, popular cities, recently visited malls with clear history, brand or mall search and shortcuts for Fashion, Shoes, Electronics, Food and Kids. Offer optional location in F01. |
| City | Heading, result count, locality, name search, Open now, sort by name or active stores. Cards show photo, description, address, floors, active stores, hours, Explore mall and Get directions. Add distance, Nearest and verified facility filters in F01/F05. |
| Mall | Banner, address, phone, website, local hours, open status, directions and share. Overview shows ordered levels and counts. Stores combines brand search, floor pills, categories, audiences, count, reset and floor grouping. Dining has cuisine filters. Add Save, Facilities and Offers when available. |
| Outlet | Photo, brand, unit number, every floor, contact actions, offerings by audience, description, weekly and holiday hours, status, last verification and mall directions. Show report action when F09 ships. Example Nike, First Floor, F-124, weekdays 10:00–21:30 and weekends 10:00–22:00. |
| All lists | Preserve state on reload, share and Back. Show loading, retry, unknown data, empty city and no matches separately. Offer clear filters or another city. Never require login to browse. |

### Design references

Use original layouts and assets. Borrow navigation ideas from [Nexus](https://www.nexusselecttrust.com/) for city and property selection, [DLF Mall of India](https://www.dlfmallofindia.com/shops) for zone, level and category controls, [DLF store details](https://www.dlfmallofindia.com/shopdetails-2-a-tu-n) for unit and contact information, [Mall of America](https://www.mallofamerica.com/directory) for directory and map switching, [its Nike page](https://www.mallofamerica.com/directory/nike) for hours and phone, and [Westfield footwear](https://www.westfield.com/en/united-kingdom/london/retailers/footwear) for audience refinement. Compare Google Maps directions and Justdial business listings when reviewing contact actions. Differentiate through a consistent directory across unrelated mall operators.

## 4. Search, filters and examples

> I want to buy sports shoes in Bangalore. Which mall should I visit?

Resolve Bangalore to Bengaluru and sports shoes to a specific footwear child category. Start with a city alias dictionary, taxonomy synonyms and recognizable phrases. Show editable city and product chips. Ask for a city when ambiguous. Return **all published malls in the selected city**, ranked by verified matching outlets, with an option to see only matches. Put malls with zero known matches or incomplete coverage after verified matches and distinguish the two states. Count distinct outlets per mall, exclude archived and permanently closed records, label temporary closures and show matching names and floors. Use stable mall name and ID to break ties. A mall click keeps the product filter. Explain the top result. Before Bengaluru is covered show an honest unavailable-city message.

| Illustrative mall | Matching stores | Later distance example |
|---|---:|---:|
| Orion Mall | 15 | 10.1 km |
| Phoenix Marketcity | 12 | 5.2 km |
| Nexus Koramangala | 8 | 7.4 km |

Orion leads on selection. Phoenix leads on distance when location is available. Distances and counts are synthetic. Also support “Which malls have Nike, Adidas and Puma?”, “Where can I buy children's shoes?”, “Is Nike open now?” and “Which floor is Zara on?”. Show each Zara branch within the city with mall, floor, hours and link. Use distinct matched brand counts for multi-brand searches.

### Mall directory fixture

| Store | Floor | Verified offerings in this example |
|---|---|---|
| Nike | L1 | Sports shoes for men, women and kids, sportswear |
| Adidas | L3 | Adult sports shoes and sportswear |
| Bata | G | Footwear for men, women and kids, accessories |
| Zara | L2 | Adult shoes, clothing for men, women and kids, accessories |
| Croma | L3 | Electronics |
| KFC | L3 | Food, fast food |

Shoes alone returns Nike, Adidas, Bata and Zara across floors. L3 alone returns Adidas, Croma and KFC. L3 plus Shoes returns Adidas. Kids plus Shoes returns Nike and Bata. Kids clothing cannot make adult shoes match. Hamleys (toys and games for children) and Levi’s (clothing and accessories for adults) are additional classification examples. Verify each outlet independently.

Default each filter to All. Combine different dimensions with AND, selections within one dimension with OR. Match a parent and descendants. Match floor codes exactly. A multi-floor shop appears once per result list. Separate total shops from matches and reset paging on changes. See [API](api.md).

## 5. Admin operations

Dashboard → city → mall → floors → outlets. Provide searchable, paged lists and create/edit panels. Separate Brand and Category menus maintain shared data. Overview counts lead to drafts, stale records, temporary closures, published and archived lists. Admins manage hours, uploads and imports. Show changes in Activity with actor, time and before/after values. Reports, facility editing, delegated users, campaigns and platform settings follow [expansion](future.md).

Use stable IDs when moving shops. Confirm archive with affected count, reason and restore option. Hide unpublished parents and their children from public listings and direct URLs. Restore each child's prior state. On successful write refresh NgRx queries, counts and public caches. A fresh public request must see the change. On failure preserve entered fields, show the reason and leave published data consistent.

## 6. Data collection and onboarding

**The largest operational risk is keeping data correct.** Ten cities × twenty malls × 150 outlets already means 30,000 records. Start with management-authorized spreadsheets, official directories and brand locators, then verify with operators. Respect reuse and image rights. Check licence, storage and attribution terms for third-party feeds. Record source, verifier, verification date and next review separately from edit time. Assign stale records for rechecking. Never publish synthetic ratings or treat missing hours as closed.

Admin chooses a single mall, downloads its Excel template, fills it offline and uploads XLSX or UTF-8 CSV. Include stable outlet key, brand, name, unit, level codes, paired categories and audiences, cuisine, phone, email, website, hours or inheritance, exceptions, image reference, source and verification date. Preview new, changed, unchanged, duplicate and rejected rows. Resolve brand aliases, validate references and export row errors. Reject other malls, malformed hours, ambiguous identities and unknown floors. No writes before confirmation. See [import contract](api.md) and [rehearsal](e2e.md).

## 7. Visual design and device support

**Concept 1 approved.** The homepage and shared header are the first implementation. Keep the brand list below the mall cards. The header must switch light and dark modes and remember the preference. Keep the green identity. Centralize every colour in theme variables including typography, backgrounds, surfaces, borders, shadows, overlays, gradients, icons, focus, hover, disabled, success, warning, error, charts and Material overrides. No component-local literal colours. A palette change should need one theme edit.

| Device | Reading order and layout |
|---|---|
| Phone | Header → search → filter sheet and selected chips → single column cards → optional labelled in-feed slot → more cards. Keep call and directions easy to reach. |
| Tablet | Two-column cards when space permits, collapsible filters, touch-friendly navigation and stacked admin forms in portrait. |
| Desktop | Header → optional top banner → filters and results grid → footer. Optional left and right sidebars on wide screens. Admin list and editor can share a split pane. |

Check keyboard operation, visible focus, screen reader names, zoom, WCAG AA contrast, touch targets and orientation changes. Avoid horizontal page scrolling. Configure reusable ad slots for top banner, left/right sidebar, in-feed and sponsored mall/store cards. Disable by default, collapse unused space and reserve dimensions before active creatives load. Label paid content. Defer actual campaigns to F12.

## 8. SEO and discovery

Use readable canonical paths such as `/india/haryana/gurugram`, `/bengaluru/malls`, `/bengaluru/phoenix-marketcity`, `/bengaluru/phoenix-marketcity/nike`, `/bengaluru/footwear` and `/bengaluru/brands/zara`. Use one canonical per entity, qualify ambiguous paths with region or unit and redirect aliases, old slugs and legacy query routes. Preserve meaningful filter state when sharing. Index curated city, category and brand pages with real coverage. Avoid indexing empty combinations, internal searches, private pages and drafts.

Render public content via Angular SSR or prerendering. Provide unique titles, descriptions, social preview tags, canonical links, image alt text, breadcrumbs, XML sitemap and robots directives. Use accurate ShoppingCenter, Store or Restaurant and BreadcrumbList structured data including only verified visible information. Refresh rendered pages and sitemap after edits. Use real 404/410 responses for unavailable public resources. Test searches such as “Nike showroom in Phoenix Mall”, “Shoe shops in Orion Mall”, “Best malls in Bengaluru”, “Zara stores in Delhi” and “Kids shopping in Noida”. Track aggregate search success, no-result terms with sensitive data removed, directions and call clicks.

## 9. Delivery and release

Keep Angular, Material, SCSS, NgRx, Express, Mongoose, MongoDB and shared TypeScript contracts. [Architecture](architecture.md) describes current paths. [Database](database.md) and [API](api.md) define proposed changes. Use [tasks](todos.md) for sequencing, [memory](memory.md) for checkpoints and [E2E](e2e.md) for regression coverage. Release after verified catalog onboarding, approved responsive designs, public and admin journeys, accessibility, SEO, security, monitoring and restore checks. Future work is separately scoped in [project expansion](future.md).
