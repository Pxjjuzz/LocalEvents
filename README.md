# AI-Based Personalised Local Events and Festival Discovery

A local-first event and festival discovery product for India. It ships a verified catalogue, a transparent offline recommender, natural-language search, saved events, simulated bookings, and a full admin register.

The product name is the official one. The interface uses the shorter wordmark **Local Events India** where space is tight.

- No cloud services, no LLM calls, no paid APIs, no telemetry.
- SQLite on disk, served by a local Express API.
- Every published record has at least one human-opened official or organiser source and a verification timestamp.
- Bookings are simulated. They never take payment and never reserve a real seat.

![Home page, dark theme](docs/screenshots/01-home-dark-1440.png)

## Quick start

Requirements: Node.js 22 or newer (the repo declares `>=20.19.0`), npm 10 or newer, Windows, macOS or Linux.

```bash
npm install
npm run db:migrate
npm run db:seed
npm run admin:create -w @led/server -- --email admin@local.test --username admin --display-name "Catalogue Admin" --password "choose a real password"
npm run dev
```

Open <http://localhost:5173>. The API runs on <http://127.0.0.1:3000> and Vite proxies `/api` to it.

For a throwaway local demo account, any password of 10 or more characters works. The Playwright suite, when run as documented below, expects the local admin `admin` / `admin password 123`; do not use that credential outside a local demo.

### Environment

Copy `.env.example` to `.env` only if you need to change defaults. Nothing is required for local loopback use.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_PATH` | `./data/local-events.db` | SQLite file location |
| `PORT` | `3000` | API port |
| `HOST` | `127.0.0.1` | Bind address |
| `APP_ORIGIN` | `http://localhost:5173` | Allowed origin for mutating requests |
| `COOKIE_SECURE` | `false` | Set true behind HTTPS |
| `SESSION_TTL_DAYS` | `14` | Session lifetime |
| `VITE_TILE_URL` | OpenStreetMap tiles | Optional tile server for the map |

## What is in the catalogue

As of 7 December 2026:

| Measure | Count |
| --- | ---: |
| Published upcoming records | 40 |
| Public events with venue and programme | 7 |
| Date-only gazette observances | 33 |
| Opened sources on file | 44 |
| States and union territories selectable | 36 |
| Cities with coordinates and aliases | 95 |

Coverage is deliberately uneven and reported as it is. Records exist in four categories: Festival (20), Culture (15), Art (3), Literature (2). Music, Food, Tech, Family, Sports, Comedy, Film and Wellness are selectable interests but have no verified upcoming records yet, so choosing one produces an honest "no upcoming records" state instead of invented listings.

The full register, including every source URL, is in [docs/SOURCES.md](docs/SOURCES.md). Verification policy and conflicts are in [REPORT.md](REPORT.md).

### Data rules

- A record is published only with an opened source and a `verifiedAt` timestamp.
- Date-only observances are typed `festival_observance`, never dressed as ticketed events.
- Unknown prices stay unknown. The UI says "Price not published", not "Free".
- Conflicting official sources are recorded as a conflict, not silently averaged. Surajkund 2027 is the current example: the Haryana press release says 5 to 21 February, an embassy page says 1 to 14 February.
- Category artwork is original vector illustration, labelled `representative_artwork`. It is not presented as event photography.
- Past records are never shown as upcoming. The reference date is India Standard Time.

## Stack

- **Web:** React 19, TypeScript, Vite 7, Tailwind CSS 4, Motion, GSAP, Lucide, TanStack Query, React Router.
- **API:** Node 22, Express 5, Drizzle ORM, better-sqlite3, Zod, bcryptjs, Helmet, cookie-parser.
- **Shared:** `@led/shared` owns types, date helpers, the natural-language parser, and the recommender, so the browser and server agree on every rule.
- **Tests:** Vitest for unit tests, Playwright for browser journeys and screenshots.
- **Map:** Leaflet loads lazily and falls back to a grouped list when tiles are unavailable.

## Repository layout

```
apps/web                 React app (pages, components, contexts)
apps/server              Express API, Drizzle schema, migrations, seed, CLI scripts
packages/shared          Types, parser, recommender, date and price formatting
data                     Seed data modules and the local SQLite file (ignored by git)
docs                     Source register, assumptions, screenshots, original HTML reference
scripts                  Artwork and source-register generators
tests/unit               Vitest suites for shared logic
tests/e2e                Playwright journeys and screenshot capture
```

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Editorial home, live counts, recommendation rails |
| `/welcome` | Guest landing: product pitch, live counts, featured records |
| `/explore` | Search, filters, chips, map, pagination |
| `/festivals` | Public festivals separated from date-only observances |
| `/calendar` | Month grid with public events and observances |
| `/events/:slug` | Full record, sources, fit breakdown, demo booking |
| `/login`, `/signup`, `/onboarding` | Local accounts and interest setup |
| `/saved`, `/bookings`, `/bookings/:id` | Personal lists and simulated bookings |
| `/profile` | Preferences, interests, history controls, location |
| `/about` | Catalogue and recommender explanation |
| `/admin` | Overview, events, sources, demo bookings, import, audit, users |

## The recommender

The recommender is deterministic and runs in the API process over the published catalogue. Scores are only shown when there is real personal evidence.

| Factor | Weight |
| --- | ---: |
| Interest match | 40% |
| Behaviour (saves and views, time-decayed) | 20% |
| Distance | 15% |
| Budget | 10% |
| Schedule | 10% |
| Sooner rather than later | 5% |

- Guests get general discovery and no numeric score.
- A signed-in user with interests gets personalised scores only for records that match a category or tag with positive affinity. Everything else is labelled "General discovery" with `score: null`.
- Unavailable factors are removed and the remaining weights are renormalised. The result is capped at 100.
- `GET /api/events/:slug` includes a per-component fit breakdown, so the number can be inspected rather than trusted.
- Behaviour history can be disabled in the profile, and cleared from it.

## Natural-language search

The parser recognises a documented grammar, never guesses silently, and shows its reading as removable chips.

- City names and aliases, including Bengaluru and Bangalore. City implies its state without adding a redundant state filter.
- All 36 states and union territories, with aliases.
- Categories and common synonyms.
- `free`, `under ₹500`, `₹2k`, and similar budget phrases. "Free" excludes records whose price is not published.
- Distance: `within 25 km`, `near me` (10 km straight line).
- Dates: today, tomorrow, this weekend, next weekend, this week, next week, this month, next month, named months, explicit dates, weekdays.
- Time of day: morning, afternoon, evening, night.
- Negation scoped to its clause: `not music`, `no comedy`.
- Leftover words become a keyword filter instead of being dropped.
- Anything ambiguous is shown as an open question above the results.

Explicit URL filters override the parsed reading. Removing a chip keeps the rest of the reading by rewriting it as explicit parameters.

## Accounts and security

- Email or username sign-in with bcrypt password hashes.
- Random session tokens stored as SHA-256 hashes; the raw token lives in an HttpOnly, SameSite=Lax cookie.
- Double-submit CSRF: `led_csrf` cookie plus `x-csrf-token` header, with an allowed-origin check on every mutating request.
- In-process rate limits on sign-in, sign-up, password change, and writes.
- Admin bootstrap only through the CLI. The web app cannot create admins.
- Every admin write is recorded in `admin_audit` with actor, action, target, and timestamp.
- Session revocation on password change and explicit sign-out.

## Demo bookings

Only the Bangalore Literature Festival record has `demoBookingEnabled`. The flow creates a local record with a reference such as `LED-J6DUJKRQ`.

- No payment is taken.
- No seat is reserved.
- No organiser receives the record.
- Capacity and cancellation are simulated locally.
- The event page, booking page, and booking list all say so.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | API and web together |
| `npm run build` | Build web and server |
| `npm start` | Serve the built web app from the API process |
| `npm run typecheck` | Typecheck all three workspaces |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Playwright journeys (starts both servers if needed) |
| `npm run test:e2e:install` | Install Playwright Chromium |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Idempotent catalogue seed |
| `npm run db:reset` | Delete and rebuild the local database (`-- --yes`) |
| `npm run db:backup` | Timestamped SQLite backup |
| `npm run admin:create -w @led/server -- ...` | Create or promote an admin |
| `npm run import:events -- file.json` | Validate and import catalogue JSON (`--commit` to write) |
| `npm run verify:sources` | Re-check source URLs (`--check`) |
| `node scripts/source-register.mjs` | Regenerate `docs/SOURCES.md` from the database |

The seed is idempotent through a stored catalogue signature, so restarting the server does not duplicate records or churn IDs.

## Admin

The admin area can create and edit records, attach sources, change status, review demo bookings, import JSON, and read the audit log. Publishing requires a source and a verification timestamp; the API rejects anything else.

The import screen exposes a downloadable template plus the state-code and city-id reference lists. Dry runs validate without writing.

## Accessibility, themes and responsiveness

- Dark is the default because the product is an evening-first discovery tool. The light theme is complete, not an afterthought.
- Both themes are checked for WCAG AA contrast, including inline status badges and placeholder text.
- Visible focus rings, keyboard reachable controls, native buttons and links, labelled fields, and `<html lang>` with landmarks.
- Reduced motion disables entrance and transition animation.
- Layouts are exercised at 360, 390, 768, 1024, 1440 and 1920 pixels.
- The map has a list fallback and never blocks the page when tiles are offline.

## Tests and evidence

```
npm run typecheck   # shared, server, web
npm test            # 37 unit tests
npm run test:e2e    # 13 browser journeys
```

Current result: typecheck passes, 37/37 unit tests pass, 13/13 Playwright journeys pass, and the production build succeeds. The screenshot suite writes 25 images to `docs/screenshots/`.

Selected evidence:

| Surface | Dark | Light |
| --- | --- | --- |
| Home | ![](docs/screenshots/01-home-dark-1440.png) | ![](docs/screenshots/07-home-light-1440.png) |
| Explore | ![](docs/screenshots/02-explore-dark-1440.png) | ![](docs/screenshots/08-explore-light-1440.png) |
| Calendar | ![](docs/screenshots/05-calendar-dark-1440.png) | ![](docs/screenshots/09-calendar-light-1440.png) |

Mobile and admin captures are in `docs/screenshots/`.

## Known limits

- The catalogue is small on purpose. It covers 40 verified records, not every event in India.
- Eight of the twelve categories have no upcoming records yet.
- The map uses public OpenStreetMap tiles. Without network access it degrades to the list.
- Bookings are a local simulation and are labelled as such everywhere.
- Distance is straight-line, not travel time.
- There is no email delivery, password reset, or social sign-in because there is no mail server or identity provider.
- The production web bundle is a single roughly 643 kB chunk plus a lazy Leaflet chunk. It is acceptable for a local single-origin app; route-level splitting is the next performance step.

## Documentation

- [REPORT.md](REPORT.md): build report, coverage, verification, test evidence, conflicts.
- [docs/SOURCES.md](docs/SOURCES.md): the full source register.
- [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md): product and data decisions made without further questions.
- [DEVLOG.md](DEVLOG.md): dated build notes.
- [docs/reference/original-events-discovery.html](docs/reference/original-events-discovery.html): the original single-file prototype, preserved unchanged for comparison.
