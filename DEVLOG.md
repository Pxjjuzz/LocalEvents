# Development log

## 8 December 2026

### Guest landing page

- Added `/welcome`, a guest-facing landing page that pitches the product, shows live catalogue counts, explains the weighted ranking, and links into the catalogue.
- Reused the existing `/api/meta` and `/api/recommendations?surface=home` endpoints, so the page degrades to honest fallback copy when the API is unreachable.
- Linked the page from the desktop nav (guests only) and the footer, and added an end-to-end smoke test plus a 360px overflow check.

## 7 December 2026

### Foundation

- Preserved the supplied prototype at `docs/reference/original-events-discovery.html` and rebuilt the product instead of extending it. The prototype used hardcoded credentials, relative dates, and invented listings.
- Set up an npm workspace with `apps/web`, `apps/server`, `packages/shared`, plus `data`, `docs`, `scripts`, `tests`.
- Pinned React 19, Vite 7, Tailwind 4, Express 5, Drizzle, better-sqlite3, Zod, bcryptjs, Vitest, and Playwright.
- Added SQLite migrations, an idempotent catalogue seed keyed by a signature, and CLI scripts for migrate, seed, reset, backup, admin bootstrap, import, and source verification.

### Catalogue

- Curated 40 upcoming records: 7 public events and 33 date-only observances across all four categories with sources.
- Loaded all 36 states and union territories and 95 cities with coordinates and aliases.
- Recorded 44 opened sources with per-field `supports` claims and timestamps.
- Noted the Surajkund 2027 date conflict instead of choosing silently.
- Drew twelve category illustrations and labelled them representative artwork.

### Product

- Built all required routes plus nested admin routes, with guards for signed-in and admin access.
- Implemented the deterministic recommender with published weights, cold-start general discovery, no fabricated confidence, and a per-event fit breakdown.
- Implemented the natural-language parser with explicit ambiguity reporting.
- Added saved events, preferences, interest setup, calendar, festivals split, Leaflet map with fallback, simulated bookings, audit log, and import review.

### Fixes during the build

- Removed the redundant state filter a city match used to add ("Bengaluru" plus "Karnataka" chips).
- Stopped month, weekday, and time vocabulary leaking into keyword filters, which had produced chips like "Keywords: february".
- Suppressed tag chips that repeated a matched state or a free-entry chip.
- Made leftover keyword text actually filter results; previously the chip appeared while the filter was skipped.
- Rewrote chip removal so the remaining parsed filters become explicit URL parameters instead of discarding the whole sentence.
- Fixed price ranges that arrived with reversed bounds.
- Replaced misleading "All day (date only)" copy with "Date only" or "Not published".
- Added upcoming-record counts to interest choices so empty categories are visible before selection.
- Added an honest empty state when a chosen category has no upcoming records.
- Darkened the light-theme accent and removed low-opacity text in calendar, badges, and placeholders to meet WCAG AA.
- Switched the search placeholder to a query the catalogue can actually answer.

### Verification

- 37 unit tests pass.
- 13 Playwright journeys pass.
- 5 screenshot tests pass and write 25 images.
- Typecheck passes for all three workspaces.
- Web and server production builds pass.
- Click-through covered 360, 390, 1440, and 1920 pixel widths in both themes.
