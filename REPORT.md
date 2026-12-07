# Build report

Date: 7 December 2026 (IST)
Product: AI-Based Personalised Local Events and Festival Discovery
Reference date used by the app: 7 December 2026

## 1. What was delivered

A full-stack, offline-first event discovery product built from the supplied single-file prototype. The prototype itself is preserved untouched at `docs/reference/original-events-discovery.html`. Nothing from its hardcoded credentials, relative dates, or invented listings was reused.

Delivered:

- React 19 + TypeScript + Vite web app with 18 routes, dark and light themes, responsive layouts, and a lazy Leaflet map.
- Express 5 API with Drizzle and SQLite, real migrations, idempotent seed, session auth, CSRF, rate limits, and audit logging.
- Shared TypeScript package for types, date logic, natural-language parsing, and the recommender, so the browser and server cannot drift.
- Admin register with events, sources, demo bookings, import, audit, and users.
- CLI for migrate, seed, reset, backup, admin bootstrap, import, and source verification.
- 37 unit tests, 13 Playwright journeys, a 25-image screenshot suite, and this documentation set.

## 2. Coverage, reported honestly

Database after seed:

| Measure | Count |
| --- | ---: |
| Published records | 40 |
| Public events | 7 |
| Date-only observances | 33 |
| Sources on file | 44 |
| Selectable states and union territories | 36 |
| Cities with coordinates and aliases | 95 |

By category:

| Category | Records | Public events | Observances |
| --- | ---: | ---: | ---: |
| Festival | 20 | 3 | 17 |
| Culture | 15 | 0 | 15 |
| Art | 3 | 2 | 1 |
| Literature | 2 | 2 | 0 |

Public events on file: Rann Utsav 2026-27, Hornbill Festival 2026, Bangalore Literature Festival 2026, Jaipur Literature Festival 2027, Kala Ghoda Arts Festival 2027, Surajkund International Crafts Mela 2027, Kochi-Muziris Biennale 2027.

The request allowed 30 to 60 verified records if possible. Forty was achievable without inventing dates. The remaining eight categories have no upcoming verified records, and the interface says so in onboarding, search, and the empty state rather than filling gaps.

The full register with per-record source URLs is in [SOURCES.md](SOURCES.md).

## 3. Verification method

Every published record required:

1. An official government, tourism, organiser, or reputable listing page.
2. The page opened and read, not inferred from a search snippet.
3. The claim broken into supported fields (`supports`), for example "dates", "venue", "official organiser".
4. A recorded verification timestamp.

Government sources used for the bulk of date-only observances:

- Department of Personnel and Training gazette for 2027 central government holidays.
- Tamil Nadu government gazette for Pongal, Thai Poosam, and related state holidays.

Event-specific sources include Gujarat Tourism, Nagaland IPR and Hornbill Festival, Bangalore Literature Festival, Jaipur Literature Festival, Kala Ghoda (Time Out listing plus organiser material), Haryana PR and Haryana Tourism, and Kochi-Muziris Biennale.

### Recorded conflicts

- **Surajkund 2027:** the Haryana press release lists 5 to 21 February 2027, while an embassy page lists 1 to 14 February. The Haryana government release was treated as primary and the conflict is stored in the source notes.
- **Kochi-Muziris Biennale:** the next edition opens on 12 December 2027. It is a future record and is labelled with its announced opening rather than an invented closing date.

## 4. Product behaviour

### Recommender

Weights: interest 40%, behaviour 20%, distance 15%, budget 10%, schedule 10%, upcoming 5%. Scores appear only when personal evidence exists. Guests and unmatched categories show "General discovery" with no number. Every event page shows the component breakdown.

### Search

The parser handles city aliases, states, categories, free and priced budgets, distances, date ranges, time of day, negation, and leftover keywords. Explicit URL filters override the parsed reading. Removing one chip rewrites the remaining reading as explicit parameters, so intent survives.

Two parser defects found during the visual pass were fixed:

- A city no longer adds a redundant state filter.
- Month, weekday, and time vocabulary no longer leaks into keyword filters, and tags that repeat a matched state or "free" are suppressed.

### Accounts

Local email or username accounts, bcrypt hashes, hashed session tokens in HttpOnly cookies, CSRF double-submit with origin checks, rate limits, and audit logging. Admin accounts exist only through the CLI.

### Bookings

Simulated only, and only for the Bangalore Literature Festival. Capacity, confirmation, and cancellation are local. No payment, no organiser notification, no seat reservation. The label appears on the event page, the booking page, and the booking list.

## 5. Test evidence

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, shared + server + web |
| `npm test` | 37/37 pass |
| `npm run test:e2e` | 13/13 pass |
| Screenshot suite | 5/5 pass, 25 images |
| `npm run build` web | Pass, 643 kB main chunk + lazy Leaflet chunk |
| `npm run build` server | Pass, 149 kB bundle |

Unit coverage: date arithmetic and formatting, price formatting, parser grammar including negation and ambiguity, recommender scoring, renormalisation, cold start, and time decay.

Browser journeys: home, plain-language search and chip removal, explicit filters surviving reload, festivals split, calendar month navigation, event detail sources and demo booking state, 404, guest redirect, theme persistence, mobile navigation, onboarding, save, demo booking and cancellation, profile persistence, and admin register and audit.

The click-through was run at 1440x900, 1920x1080, 390x844, and 360x780, in dark and light themes. Screenshots are in `docs/screenshots/`.

## 6. Design direction

The supplied `design.md` called for an editorial travel-magazine feel rather than a dashboard. The build uses:

- Warm amber accent on a near-black warm neutral base, with a complete cream light theme.
- Manrope for display and Inter for interface text, with a compressed display scale and thin rules.
- Deliberate asymmetry on the home hero, editorial section labels, and photography-like category artwork drawn for this project.
- Dial setting: ENERGY 2, RHYTHM 3, MOTION 2. Motion is used for entrance and hover feedback only, and it stops under reduced motion.

Contrast was measured rather than eyeballed. The light-theme accent was darkened from `#b4661a` to `#96500f` so button text passes AA, and low-opacity text in calendars, badges, and placeholders was replaced with full-strength muted ink.

## 7. Deliberate exclusions

- No LLM, cloud model, telemetry, or paid API.
- No real ticketing, payment, organiser integration, or seat inventory.
- No email, password reset, or social login.
- No fabricated reviews, user counts, security certifications, or partner logos.
- No invented event photography. Category artwork is labelled as representative.

## 8. Known gaps and next steps

1. Add verified Music, Food, and Theatre records to widen interest coverage. This needs real sources, not filler.
2. Route-level code splitting to reduce the 643 kB main bundle.
3. Import more states and cities beyond the current 95, using the same coordinate and alias discipline.
4. Replace the public OSM tile dependency with a packaged offline tile set if fully offline maps are required.
5. Add structured source re-verification scheduling; the CLI can check URLs, but it does not yet diff page content.
6. Consider a real organiser handoff for bookings, which would require an external system and is outside the offline constraint.

## 9. Reproduction

```bash
npm install
npm run db:migrate && npm run db:seed
npm run admin:create -w @led/server -- --email admin@local.test --username admin --display-name "Catalogue Admin" --password "local demo password"
npm run dev
```

Then open <http://localhost:5173>. To reproduce the test evidence:

```bash
npm run typecheck
npm test
npm run test:e2e:install
npm run test:e2e
```

The Playwright suite expects a local admin named `admin` with password `admin password 123`. That credential is for the local test database only.
