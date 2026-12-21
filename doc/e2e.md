# End-to-end acceptance plan

Each E2E ID maps to the same [requirement ID](requirements.md). Full scenarios remain pending unless recorded below. A `@playwright/test` smoke suite ([e2e/smoke.spec.ts](../e2e/smoke.spec.ts)) covers guest discovery, city selection, brand search & reload, theme persistence, `/admin` auth guard, and phone/tablet/desktop viewport overflow (`P01`–`P02`, `P23`, `Q01`–`Q02`, `A01`–`A02`), wired to GitHub Actions CI with MongoDB 7 and `seed:gurgaon` (`MC-061`). Future cases stay deferred until promoted. Change the case and automated spec with the feature. Record run date, commit, device, evidence and pass/fail/blocked outcome in the delivery task. Keep historical checkpoints in [memory](memory.md).

## Harness and fixtures

Use Playwright against Angular, Express and an isolated disposable MongoDB database. Seed and reset deterministic data between runs. Keep guest, standard user and admin sessions separate. Use the [directory fixture](requirements.md), a second mall with duplicate brands, another city, empty and partial malls, aliases, holiday schedules and unpublished records. Never import test rows into a live directory. Freeze the clock for hours and control permission prompts. Intercept third-party calls only. Exercise the real API and persistence through reloads.

Run guest discovery, admin authorization, edit/archive/restore and import smoke cases on pull requests once built. Run full regression on Chromium, WebKit and Firefox with phone, tablet and desktop coverage before release. Include route reloads, keyboard traversal, duplicate requests, errors, rejected access and slow responses. Capture redacted traces for failures. Separate pending scenarios from passing CI results.

## Public journeys

| Case | Feature | Action and expected result |
|---|---|---|
| E2E-P01 | Home and public browsing | Open home signed out, visit a city and mall, refresh without a login redirect. |
| E2E-P02 | City selection | Select Gurgaon and verify only its malls appear, then switch cities and check previous results clear. |
| E2E-P03 | Type a city | Type Gurgaon and Gurugram, choose by keyboard and reach the same canonical city. Disambiguate same-name cities by state and country. |
| E2E-P04 | Malls by city | Load a city with two malls, verify both and exclude another city. Open an empty city and expect a helpful message. |
| E2E-P05 | Mall image and description | Load a photographed mall and verify the description. Break its image URL and check the fallback. |
| E2E-P06 | Mall address | Save a known address, reload the catalog API and compare the returned street and public card subtitle with input. |
| E2E-P07 | Floor count | Open a three-floor fixture and check the badge says three floors. |
| E2E-P08 | Dedicated mall page | Open a shared mall URL and verify overview, address, active store count, ordered levels and directory belong to that mall. |
| E2E-P09 | Shops by mall | Open mall A with a brand also in B. Verify only A’s outlet and contact appear. |
| E2E-P10 | Floor filtering | Select LG, L1 and L11 separately. Verify exact matches and one result for a multi-floor outlet on either level. |
| E2E-P11 | Category filtering | Choose Shoes with All floors and verify the four expected outlets below. Add L3 and get only Adidas. Clear both. |
| E2E-P12 | Multiple categories and audiences | Search kids’ shoes. Include a verified kids’ footwear outlet and exclude a store selling adult shoes and kids’ shirts only. |
| E2E-P13 | Shop image and description | Load the directory, compare the photo and text with the fixture and verify a missing image does not hide the card. |
| E2E-P14 | Contact number | Compare shops with and without phone data. Verify correct number and no empty phone row. |
| E2E-P15 | Shop details and contact actions | Deep-link to one outlet, check unit, floors, address, offerings, email, website and phone links and return to the filtered mall. |
| E2E-P16 | Opening hours | Give a mall weekend hours, override one shop on Sunday and close another on a holiday. Check all three schedules. |
| E2E-P17 | Open now | Freeze local time before, at and after opening and closing, including overnight. Verify the filter excludes unknown hours and temporary closures. |
| E2E-P18 | Directions | Tap directions from a mall and its shop and inspect the same encoded coordinates. Missing coordinates use verified address or disable the action. |
| E2E-P19 | Directory search and share | Search a shop name, combine floor and category, copy the URL and open a new session. Verify filters, count and back navigation. |
| E2E-P20 | City-wide brand search | Search Zara across two malls and check both units, no other city and no archived outlet. |
| E2E-P21 | Shopping intent search | Run the Bangalore question below and verify every city mall, matching counts, zero matches, unknown coverage and city isolation. |
| E2E-P22 | Dining and entertainment | Open Dining, filter by cuisine and floor, clear and browse cinemas, games and services without retail-only results. |
| E2E-P23 | Home discovery | Use popular city, mall name and category shortcuts. Revisit a mall, clear recent history and verify it disappears. |
| E2E-P24 | City listing controls | Search by mall name, apply Open now, sort by active outlet count and verify totals after clearing filters. |
| E2E-P25 | Verification date | Update a phone without verification and verify the date stays unchanged. Confirm verification and see the new date. |
| E2E-P26 | User authentication | Register, log in, refresh, log out and verify public browsing still works and protected access ends. |

## Admin journeys

| Case | Feature | Action and expected result |
|---|---|---|
| E2E-A01 | Admin authentication | Sign in as admin and load dashboard. Sign out and revisit the protected URL. |
| E2E-A02 | Role enforcement | Try a catalog write as guest and regular user. Expect rejection and unchanged data. Repeat as admin and verify success. |
| E2E-A03 | Add city | Create a city, reload and find it once in public selection. |
| E2E-A04 | Edit city | Change the state, refresh and confirm the updated dropdown label. |
| E2E-A05 | Activate or deactivate city | Disable a city, verify it leaves public discovery, restore it and check links survive. |
| E2E-A06 | Add mall | Add a mall to A, reload A and B, verify it appears only in A. |
| E2E-A07 | List malls | Load two malls and compare their names and cities to saved values. |
| E2E-A08 | Edit mall | Rename a mall and confirm its existing shops remain attached after reload. |
| E2E-A09 | Delete or restore mall | Archive the mall, verify its outlets vanish from public search and restore without reviving separately archived shops. |
| E2E-A10 | Mall image upload | Upload a valid mall photo, reload and verify the returned resource displays. |
| E2E-A11 | Add shop | Create a shop under a selected mall, refresh and confirm the public card is present there. |
| E2E-A12 | List shops | Check saved outlet, mall, floor, type and phone against the table after reload. |
| E2E-A13 | Edit or move shop | Move a shop to another floor and unit, edit its phone and verify old filters lose it and new filters show it. |
| E2E-A14 | Delete or restore shop | Archive an outlet, reload public search, counts and direct URL, verify removal and restore the same ID once. |
| E2E-A15 | Shop image upload | Upload a shop photo and verify it appears for that shop after reload. |
| E2E-A16 | Admin search and pagination | Page mall and shop lists, search from a later page, verify matching rows and reset. |
| E2E-A17 | Category management | Add a child category and synonym. Verify public selection after assignment and reject cycles or orphaning a used child. |
| E2E-A18 | Floor management | Create ordered LG, G and L1, assign a shop, reject removal of an occupied level until reassignment. |
| E2E-A19 | Timing management | Save weekly hours and holiday override, reject an overlapping interval and confirm inherited values after clearing override. |
| E2E-A20 | Bulk Excel and CSV import | Run the mixed workbook and CSV rehearsal below. Verify isolation, preview counts, row errors, corrections and idempotent retry. |
| E2E-A21 | Temporary closures | Close an outlet temporarily, verify warning and exclusion from Open now, reopen it without losing its hours. |
| E2E-A22 | Admin activity history | Edit, import, archive and restore. Check authorized history for actor, time, entity and change with no secrets. |
| E2E-A23 | Brand management | Create Nike, attach two outlets, edit its logo once and verify both retain distinct contact details and local offerings. |
| E2E-A24 | Dashboard overview | Compare published, draft, closed and stale totals with fixtures. Open each count and verify the filtered records. |
| E2E-A25 | Draft and publish | Save incomplete draft, check guest invisibility, reject incomplete publication, complete and publish once. |
| E2E-A26 | Offering assignment | Assign two floors, footwear for adults and clothing for kids, save and reopen. Reject a floor owned by another mall. |

## Release checks

| Case | Feature | Action and expected result |
|---|---|---|
| E2E-Q01 | Responsive redesign | After approval check all page types at 360, 768 and 1440 px, portrait and landscape. Verify keyboard focus, labels, contrast and no page overflow. |
| E2E-Q02 | Theme variables | Change the theme palette centrally and inspect controls, overlays, status chips and focus styles across public and admin views. Check components for literal colours. |
| E2E-Q03 | Advertisement-ready layout | Disable all placements and verify full content width. Enable test slots, verify labels, stable layout and no sidebars on phones. |
| E2E-Q04 | SEO and stable URLs | Run the crawl and canonical checks below including old links, archived pages and duplicate slugs. |
| E2E-Q05 | Resilience and accessibility | Simulate slow requests, failure, empty results and retry. Verify no stale data, announced counts, accessible controls and preserved selections. |
| E2E-Q06 | Analytics and operations | Search with and without matches, inspect aggregate events without personal data, simulate API failure and rehearse recovery from a backup. |
| E2E-Q07 | Automated E2E coverage | Run seeded smoke tests in CI, deliberately break one expectation in isolation and verify a failed build with useful diagnostics. |
| E2E-Q08 | Server pagination | Filter before paging, page through equal names without gaps or repeats, reset on filter change and check a bounded response. |
| E2E-Q09 | Validation and sessions | Submit invalid fields and files on every write, check no residue, then expire credentials and verify writes stop while browsing continues. |

## Expansion

| Case | Feature | Action and expected result |
|---|---|---|
| E2E-F01 | Nearby malls and current location | Request location only on action, calculate distance with a 2dsphere index, sort nearest and retain manual city search on denial. |
| E2E-F02 | Favorites and wishlist | Save a mall, outlet and brand to an account, reload, remove and confirm another user cannot see them. |
| E2E-F03 | Moderated ratings and reviews | Hide unverified scores. Submit a review, moderate it and verify only approved reviews affect the aggregate. |
| E2E-F04 | Venue expansion | Add venueType for shopping complexes, high streets and markets such as CyberHub and Galleria. Verify mall-only filters and venues without floors. |
| E2E-F05 | Facilities and travel | Admin verifies parking charges, entrances, metro, lifts, wheelchair access, accessible toilets, ATMs, baby care, information desk, EV charging, cinema and food court. Filter by facility and hide unverified values. |
| E2E-F06 | Scoped management | Assign mall managers to malls and verified store owners to outlets. Try another scope through UI and API, deny both. Super admin alone manages assignments and platform settings. |
| E2E-F07 | Offers, sales and events | Publish a festival discount and event with local start and end times. Check eligible venue, expiry and withdrawal. |
| E2E-F08 | Compare malls and plan a trip | Compare verified facilities and matching brands. Request Nike, Zara, Croma, Starbucks and H&M. Rank fixtures Phoenix Marketcity 5/5, Orion 4/5 and Nexus 3/5, counting each brand once. |
| E2E-F09 | Incorrect information reports | Report permanent closure, relocation, wrong phone or hours, missing shop or other issue. Admin accepts or rejects with audit history. Only accepted corrections change public data. |
| E2E-F10 | Indoor maps and wayfinding | With authorized floor plans, navigate entrance to shop and shop to shop across levels. Check accessible route and list fallback when maps are missing. |
| E2E-F11 | Languages and installable web app | Switch English, Hindi and regional language without losing filters. Install PWA, reload offline and label stale data. Never present cached status as live. |
| E2E-F12 | Advertising and subscriptions | Exercise consent and admin controls for direct banners, local ads, AdSense, sponsored shops or malls and featured brands. Label paid results, preserve organic ranking, expire campaigns and check tenant isolation for paid analytics and management subscriptions. |
| E2E-F13 | Geographic expansion | Add another verified city then a second country with a duplicate city name. Verify country, time zone, localized hours, phone and currency separation. |
| E2E-F14 | Embedded maps and live updates | Switch between list and map, verify identical filters, archive a shop in a second session and check the open view refreshes without duplicates. |

## Detailed rehearsals

**P21** — Seed Bengaluru with three malls containing 15, 12 and 8 verified sports-shoe outlets, one verified mall with zero, one incomplete mall and a matching outlet in Gurgaon. Search “I want to buy sports shoes in Bangalore. Which mall should I visit?” Expect five Bengaluru malls in all pages combined. Check descending verified counts, separate zero and unknown coverage, no Gurgaon leakage and matching outlets after clicking through. Repeat with no Bengaluru catalog and verify no invented listings.

**A20** — For mall A prepare six rows with distinct outcomes. One new, one changed, one unchanged, one duplicate of an earlier key, one foreign mall and one invalid level with bad hours. Check exact preview and error rows, cancel and verify zero writes. Remove the duplicate and foreign rows, fix the invalid new row and preview again. Confirm two inserts, one update and one unchanged. Repeat confirmation and reimport with no extra rows. Verify mall B unchanged. Repeat with both file types, leading zeros and quoted commas. Reject stale previews, forbidden roles, formulas and unsupported formats. Simulate interrupted commit, verify rollback, retry and compare public totals and audit entries.

**Q04** — Fetch populated city, mall, store, category and brand HTML with JavaScript disabled. Verify title, description, social tags, heading, visible business facts, canonical, breadcrumbs and valid JSON-LD. Follow aliases and legacy links to the correct destination. Check sitemap includes each public canonical once. Archive a shop, refresh sitemap and verify unavailable status and no private URLs. Check shared filter state survives while avoiding duplicate indexing.


## Homepage smoke test

Run the web app with `npm run dev:web`. In another terminal at the repository root, with Playwright available to Node and its Chromium installed, run `node apps/web/e2e/home.cjs`. For an isolated install use `npm install --prefix /tmp/mallcity-test playwright`, then `/tmp/mallcity-test/node_modules/.bin/playwright install chromium` and `NODE_PATH=/tmp/mallcity-test/node_modules node apps/web/e2e/home.cjs`. Optional MALLCITY_URL and CHROMIUM_PATH override the origin and browser executable.

The [smoke test](../apps/web/e2e/home.cjs) intercepts the catalog API. It checks both palettes and overflow at three widths, reload persistence, deduplicated brand buttons below malls, two matching malls, outlet filtering and city isolation. With an empty catalog, manually check that only suggested searches appear and no outlet is claimed. Also verify focus, contrast, keyboard access and overlays on the existing admin and login pages. Real database coverage remains pending.

## Admin sign-in regression

[E2E-A01](../apps/web/e2e/admin-login.cjs) covers an interrupted login, rejected credentials, preserved return URL, successful retry, authenticated reload and logout. Run using the [README](../README.md) instructions. Only the network interruption is simulated. Use a disposable database with an isolated test administrator.
