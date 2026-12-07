# Assumptions and decisions

These are the decisions taken to keep building without asking further product questions. Each one is reversible and named where it matters.

## Scope and runtime

1. **Local-first is literal.** The API, database, recommender, parser, and assets all run on the same machine. There is no cloud deployment path, no model endpoint, and no third-party runtime dependency beyond public map tiles.
2. **SQLite is the system of record.** The file lives at `data/local-events.db` and is ignored by git. Migrations, seed, backup, and reset are first-class commands.
3. **One origin in production.** The Express process serves the built web app, so cookies, CSRF, and routing stay simple. In development Vite proxies `/api`.
4. **India Standard Time is the only timezone used for "today".** Dates are stored as ISO calendar dates, not instants, so a record never shifts a day when viewed elsewhere.
5. **Node 22 is the tested runtime.** The declared floor is Node 20.19 because of Vite 7.

## Catalogue and data

6. **Forty verified records beat sixty padded ones.** Records were included only when an official or organiser page could be opened and read. The shortfall in categories is shown, not hidden.
7. **Observances are date-only records, not events.** They have no venue or programme, are typed `festival_observance`, and cannot be booked.
8. **Every record carries its sources.** Publishing without a source and a verification timestamp is blocked in the API, not just discouraged in the UI.
9. **Conflicts are recorded, not resolved silently.** Where two official pages disagree, the primary government source wins and the conflict is kept in the source notes.
10. **No invented prices.** A missing price is `null` and renders as "Price not published". "Free" is a real zero, not a placeholder.
11. **Past records are excluded from discovery.** The catalogue may keep them for admin review, but public search, rails, festivals, and calendar start from today.
12. **Category artwork is representative.** Twelve original SVGs stand in for photography and are labelled `representative_artwork` in the data and in the UI.
13. **The 95 cities are a curated set, not a gazetteer.** They cover the catalogue, major metros, and state capitals, with coordinates and aliases. Missing cities can be added without schema changes.

## Categories and interests

14. **All twelve categories remain selectable even when empty.** Hiding them would misrepresent the taxonomy. Instead, onboarding and the profile show an upcoming-record count per category, including "No upcoming records yet".
15. **Interest matching is category and tag based.** No semantic embeddings and no inferred taste. A category with no positive affinity scores nothing for that record.
16. **A user without interests stays in general discovery.** The app does not invent a profile from a city or a single page view.

## Recommender

17. **Weights are fixed and published:** interest 40, behaviour 20, distance 15, budget 10, schedule 10, upcoming 5.
18. **No personal evidence means no score.** Records outside a user's categories or tags return `mode: "general"` and `score: null`. This is deliberately less impressive than a fake 92% match.
19. **Unavailable factors are removed and remaining weights renormalised.** For example, distance drops out when either point is unknown.
20. **Distance is straight-line kilometres**, not travel time or walking routes.
21. **Behaviour decays with a half-life** and can be disabled or cleared by the user.
22. **Scores are rounded for display.** The underlying components remain visible on the event page.

## Search

23. **The parser is a small documented grammar, not a model.** Recognised: city aliases, states, categories, free and budget phrases, distance, near me, relative and explicit dates, time of day, negation, and known tags.
24. **Explicit URL parameters beat the parsed sentence**, so filters and links are predictable.
25. **Removing a chip preserves the rest of the reading** by rewriting the remaining filters explicitly and dropping the sentence.
26. **"Free" excludes records whose price is unknown**, because unknown is not free.
27. **Ambiguity is surfaced, not guessed.** "Near me" without a location, a festival name used as a date, and a budget word without a number all produce an open question.
28. **Residual words become a keyword filter**, not decoration. A keyword chip always narrows the results.

## Accounts and security

29. **Email or username is accepted at sign-in.** Both are normalised and unique.
30. **Sessions are server-side and hashed at rest.** The raw token exists only in the HttpOnly cookie.
31. **CSRF uses double submit plus origin check.** SameSite=Lax alone was not treated as sufficient.
32. **Admins are created only by CLI.** No web path promotes a user.
33. **The local demo admin is disposable.** README and REPORT state the local test credential and warn against using it outside a demo.
34. **Rate limits are in-process.** They are appropriate for a single local process; a multi-process deployment would need shared storage.
35. **No password reset and no email.** There is no mail server, and pretending otherwise would be a dead end.

## Bookings

36. **Only one record is bookable**, the free Bangalore Literature Festival, because a demo needs one honest, low-risk flow.
37. **Bookings are local simulations.** No payment, no seat reservation, no organiser notification, no QR ticket. The UI says this on every surface where a booking appears.
38. **Capacity is simulated** and cancellation returns the place.

## Map and location

39. **Device location is permission-gated.** The app asks only after an explicit action, and manual city selection always remains available.
40. **The map is optional.** Leaflet is loaded on demand, and a grouped list is always offered as a fallback.
41. **Public OSM tiles are used when reachable.** Nothing is proxied through a paid provider, and no coordinates are sent anywhere unless the user opens the map.

## Interface

42. **Dark is the default** because discovery is an evening activity and the editorial direction is warm and low-light. Light is a complete alternative, not a filter.
43. **The official product name is kept in metadata and documentation.** The shorter wordmark is a layout decision, not a rename.
44. **Category illustrations are drawn for this project.** No stock photography, no AI-generated people, no invented event photos.
45. **The original HTML file is reference only.** It is preserved byte-for-byte under `docs/reference/` and is not loaded by the app.

## Testing and delivery

46. **Unit tests target shared logic**, because that is where silent wrong answers would live.
47. **Browser tests target journeys and states**, including guest access, validation, empty states, demo booking, and admin.
48. **Screenshots are generated by the app**, not mocked, at named breakpoints in both themes.
49. **Coverage is reported honestly.** This document and REPORT.md name what is missing rather than implying national completeness.
