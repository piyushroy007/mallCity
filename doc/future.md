# Project expansion

Approved direction for later phases. Use the [requirements inventory](requirements.md) for current implementation status. Promote work in [todos](todos.md) when scheduled and record decisions in [memory](memory.md). These features do not block the Gurgaon launch.

| ID | Expansion | Expected behavior and acceptance |
|---|---|---|
| F01 | Nearby malls and current location | Request location only on action, calculate distance with a 2dsphere index, sort nearest and retain manual city search on denial. |
| F02 | Favorites and wishlist | Save a mall, outlet and brand to an account, reload, remove and confirm another user cannot see them. |
| F03 | Moderated ratings and reviews | Hide unverified scores. Submit a review, moderate it and verify only approved reviews affect the aggregate. |
| F04 | Venue expansion | Add venueType for shopping complexes, high streets and markets such as CyberHub and Galleria. Verify mall-only filters and venues without floors. |
| F05 | Facilities and travel | Admin verifies parking charges, entrances, metro, lifts, wheelchair access, accessible toilets, ATMs, baby care, information desk, EV charging, cinema and food court. Filter by facility and hide unverified values. |
| F06 | Scoped management | Assign mall managers to malls and verified store owners to outlets. Try another scope through UI and API, deny both. Super admin alone manages assignments and platform settings. |
| F07 | Offers, sales and events | Publish a festival discount and event with local start and end times. Check eligible venue, expiry and withdrawal. |
| F08 | Compare malls and plan a trip | Compare verified facilities and matching brands. Request Nike, Zara, Croma, Starbucks and H&M. Rank fixtures Phoenix Marketcity 5/5, Orion 4/5 and Nexus 3/5, counting each brand once. |
| F09 | Incorrect information reports | Report permanent closure, relocation, wrong phone or hours, missing shop or other issue. Admin accepts or rejects with audit history. Only accepted corrections change public data. |
| F10 | Indoor maps and wayfinding | With authorized floor plans, navigate entrance to shop and shop to shop across levels. Check accessible route and list fallback when maps are missing. |
| F11 | Languages and installable web app | Switch English, Hindi and regional language without losing filters. Install PWA, reload offline and label stale data. Never present cached status as live. |
| F12 | Advertising and subscriptions | Exercise consent and admin controls for direct banners, local ads, AdSense, sponsored shops or malls and featured brands. Label paid results, preserve organic ranking, expire campaigns and check tenant isolation for paid analytics and management subscriptions. |
| F13 | Geographic expansion | Add another verified city then a second country with a duplicate city name. Verify country, time zone, localized hours, phone and currency separation. |
| F14 | Embedded maps and live updates | Switch between list and map, verify identical filters, archive a shop in a second session and check the open view refreshes without duplicates. |

## Dependencies and rollout

- Expand venue types after mall search works reliably. Verify CyberHub and Galleria Market before onboarding. Keep international search compatible with local names and units.
- Reuse verified offerings for comparisons. Pilot nearby discovery with explicit consent and avoid storing precise user locations. Indoor navigation needs licensed plans, level transitions and accessible paths.
- Public guests keep free browsing. Signed-in users can save and review. Verify ownership before assigning outlet managers. Mall managers manage only assigned properties. Global admins curate directory data. Super admins control assignments, permissions, settings and advertising.
- Intake reports and reviews through separate moderation queues with reasons, timestamps and abuse handling. A submitted correction cannot overwrite verified information directly.
- V1 reserves disabled ad slots. Later enable sponsored listings, direct local campaigns, brand placements, festival promotions, AdSense and paid operator dashboards only with appropriate disclosures, consent and access controls. Keep organic search ranking independent of payment.
- Scale data collection with licensed providers, operator spreadsheets, verified owners and reviewed corrections. Agree on recheck intervals and reporting ownership before adding cities.
