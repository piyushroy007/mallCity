# Proposed API contract

The [routers](../apps/api/src/routers/) are the current contract. These proposed endpoints sit under `/api/v1`. Preserve singular city, mall, shop and shared aliases during client transition. Existing array consumers need an adapter before switching to paginated objects.

| Public read | Expected result |
|---|---|
| GET /cities?q=Gurgaon | Alias matches with region and country |
| GET /cities/:id/malls | Published malls with floor totals, coverage, counts, address and local status |
| GET /malls/:id | Overview, hours, ordered floors and available filter options |
| GET /malls/:mallId/shops?category=footwear&audience=kids&floor=L3 | Matches with outlet IDs, unit, floors, contact and local status |
| GET /shops/:id | Full outlet, verified information, brand and mall destination |
| GET /categories and /brands | Selectable catalog, aliases and hierarchy |
| GET /search?city=bengaluru&q=sports%20shoes | Parsed intent, ranked malls, distinct counts, coverage and matching outlet previews |
| GET /cities/:id/brands/:slug/shops | Branches by mall with contact and directions |

Omit floor for all levels, omit category for all products. Support q, cuisine, audience, openNow, sort, page and pageSize. Repeat a parameter for multiple selections. Use the [filter rules](requirements.md). Filter on server before counts and paging. Default 20, proposed maximum 100. Append ID to stable sort. Return items, page, pageSize, total and applied filters. Return 200 with empty items for valid empty lists. Encode a verified destination in [Google Maps directions](https://developers.google.com/maps/documentation/urls/get-started) using `https://www.google.com/maps/dir/?api=1&destination=LAT,LNG`. Reverse GeoJSON coordinate order here.

## Admin writes

Keep register, login and current-user flows. Verify authenticated admin and target permissions server-side. Support POST collection, PATCH by ID, POST /:id/archive and /:id/restore for managed resources. Use PATCH for status, floor, timing, contact and offering changes. Verify referenced IDs, allowed fields, file type and size, normalized inputs and version on edits. Return 201 for creates, 200 for updates, 400 for invalid inputs, 401/403 for access violations, 404 for hidden resources and 409 for conflicts. Return stable error codes, field paths and safe messages. Avoid orphaned uploads. Record audit events and invalidate affected public lists and pages after commit.

## Single-mall import

1. GET /admin/malls/:id/imports/template provides XLSX and CSV templates with allowed floor and category codes. Keep phone, unit and external key as text. Pair each offering with its own audiences, for example `footwear:MEN,WOMEN / clothing:KIDS`.
2. POST /admin/malls/:id/imports/preview validates file size, workbook format, columns, required fields, IDs, duplicates within file and database, hours and permissions. Reject formula cells and macros. Never evaluate workbook code. Return batch ID, digest, row numbers, safe downloadable error report and before/after counts. Do not modify catalog records.
3. Correct and preview again. Require explicit confirmation of a clean batch. Reject stale previews if data, permissions or target changed. POST /admin/malls/:id/imports/:batchId/confirm atomically upserts by mall and stable external key. Missing rows never imply deletion. Retry must return the prior result. Publish only reviewed records.
4. On failure roll back the batch. Log actor and outcome, protect exported spreadsheet cells from formula execution, reconcile counts and refresh the public directory. Verify with the [import case](e2e.md).
