import { Router } from "express";
import {
  currentWeekend,
  endOfMonth,
  istDateString,
  parseNaturalLanguage,
  searchQuerySchema,
  type EventCardData,
  type ParsedChip,
  type SearchFilters,
} from "@led/shared";
import { db } from "../db/client.js";
import { interactions } from "../db/schema.js";
import { requireUser } from "../lib/auth.js";
import { getEventBySlug, queryEvents } from "../lib/catalogue.js";
import { HttpError, notFound } from "../lib/errors.js";
import { buildRails } from "../lib/rails.js";
import { catalogueContext } from "../lib/request-context.js";
import {
  categoryCounts,
  emptyFilters,
  fitFor,
  runSearch,
  toCard,
  bookingStateFor,
} from "../lib/search.js";
import { loadViewer, rankingProfile, resolveAnchor, isPersonalisationReady } from "../lib/viewer.js";
import { parseWith } from "../lib/validate.js";

export const eventsRouter: Router = Router();

function hasRawKey(req: { query: Record<string, unknown> }, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(req.query, key);
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

interface FilterResolution {
  filters: SearchFilters;
  chips: ParsedChip[];
  ambiguities: string[];
  recognized: boolean;
}

function resolveFilters(
  req: { query: Record<string, unknown> },
  query: ReturnType<typeof searchQuerySchema.parse>,
  today: string,
): FilterResolution {
  const context = catalogueContext();
  const parsed = parseNaturalLanguage(query.q, {
    today,
    cities: context.cities,
    states: context.states,
    knownTags: context.tags,
  });

  const filters = emptyFilters();
  const parsedKeys = Object.keys(parsed.filters) as (keyof SearchFilters)[];

  for (const key of parsedKeys) {
    // `q` is the sentence itself, so its leftover words always apply; every
    // other parsed filter yields to an explicit query parameter.
    if (key !== "q" && hasRawKey(req, key)) continue;
    const value = parsed.filters[key];
    if (value === undefined) continue;
    (filters as unknown as Record<string, unknown>)[key] = value;
  }

  if (hasRawKey(req, "cityId") && query.cityId) filters.cityId = query.cityId;
  if (hasRawKey(req, "stateCode") && query.stateCode) filters.stateCode = query.stateCode.toUpperCase();
  if (hasRawKey(req, "category")) filters.categories = asArray(query.category);
  if (hasRawKey(req, "excludeCategory")) filters.excludeCategories = asArray(query.excludeCategory);
  if (hasRawKey(req, "tag")) filters.tags = asArray(query.tag);
  if (hasRawKey(req, "maxPricePaise")) filters.maxPricePaise = query.maxPricePaise ?? null;
  if (hasRawKey(req, "includeUnknownPrice")) filters.includeUnknownPrice = query.includeUnknownPrice ?? false;
  if (hasRawKey(req, "radiusKm")) filters.radiusKm = query.radiusKm ?? null;
  if (hasRawKey(req, "dateFrom")) filters.dateFrom = query.dateFrom ?? null;
  if (hasRawKey(req, "dateTo")) filters.dateTo = query.dateTo ?? null;
  if (hasRawKey(req, "timeOfDay")) filters.timeOfDay = query.timeOfDay ?? null;
  if (hasRawKey(req, "eventType")) filters.eventType = query.eventType ?? null;
  if (hasRawKey(req, "availableOnly")) filters.availableOnly = query.availableOnly ?? false;
  if (filters.cityId !== null) filters.anchorCityId = filters.cityId;

  const ambiguities = [...parsed.ambiguities];
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    throw new HttpError(400, "bad_date_range", "The start date is after the end date.");
  }

  return {
    filters,
    chips: buildChips(filters, [parsed.chips], context),
    ambiguities,
    recognized: parsed.recognized || parsedKeys.length > 0,
  };
}

function buildChips(
  filters: SearchFilters,
  parsedChips: ParsedChip[][],
  context: ReturnType<typeof catalogueContext>,
): ParsedChip[] {
  const chips: ParsedChip[] = [];
  const seen = new Set<string>();
  const push = (chip: ParsedChip) => {
    if (seen.has(chip.key)) return;
    seen.add(chip.key);
    chips.push(chip);
  };
  for (const chip of parsedChips.flat()) push(chip);

  if (filters.q) push({ key: "keyword", label: `“${filters.q}”`, kind: "keyword", value: filters.q });
  if (filters.cityId !== null && !chips.some((chip) => chip.kind === "city")) {
    const city = context.citiesById.get(filters.cityId);
    push({ key: "city", label: city?.name ?? "Selected city", kind: "city", value: filters.cityId });
  }
  if (filters.stateCode && !chips.some((chip) => chip.kind === "state")) {
    const state = context.statesByCode.get(filters.stateCode);
    push({ key: "state", label: state?.name ?? filters.stateCode, kind: "state", value: filters.stateCode });
  }
  for (const category of filters.categories) {
    push({ key: `category:${category}`, label: category, kind: "category", value: category });
  }
  for (const category of filters.excludeCategories) {
    push({ key: `excludeCategory:${category}`, label: `Not ${category}`, kind: "excludeCategory", value: category });
  }
  for (const tag of filters.tags) push({ key: `tag:${tag}`, label: tag, kind: "tag", value: tag });
  if (filters.maxPricePaise !== null && !chips.some((chip) => chip.kind === "price")) {
    push({
      key: "price:max",
      label: filters.maxPricePaise === 0 ? "Free entry" : `Under ₹${Math.round(filters.maxPricePaise / 100).toLocaleString("en-IN")}`,
      kind: "price",
      value: filters.maxPricePaise,
    });
  }
  if (filters.radiusKm !== null && !chips.some((chip) => chip.kind === "radius" || chip.kind === "nearMe")) {
    push({ key: "radius", label: `Within ${filters.radiusKm} km`, kind: "radius", value: filters.radiusKm });
  }
  if (filters.dateFrom && !chips.some((chip) => chip.kind === "date")) {
    push({ key: "date", label: filters.dateTo && filters.dateTo !== filters.dateFrom ? `${filters.dateFrom} to ${filters.dateTo}` : filters.dateFrom, kind: "date", value: filters.dateFrom });
  }
  if (filters.timeOfDay && !chips.some((chip) => chip.kind === "time")) {
    push({ key: "time", label: filters.timeOfDay.replace(/^./, (c) => c.toUpperCase()), kind: "time", value: filters.timeOfDay });
  }
  return chips;
}

eventsRouter.get("/search", (req, res) => {
  const today = istDateString();
  const query = parseWith(searchQuerySchema, req.query);
  const viewer = loadViewer(req.user?.id ?? null);
  const resolution = resolveFilters(req, query, today);

  let anchor = resolveAnchor(viewer, {
    lat: query.lat,
    lng: query.lng,
    cityId: resolution.filters.cityId,
  });

  if (resolution.filters.radiusKm !== null && anchor === null) {
    resolution.ambiguities.push(
      "A distance filter needs a location. Choose a city or allow approximate location first.",
    );
    resolution.filters.radiusKm = null;
  }
  if (anchor) {
    resolution.filters.anchorLat = anchor.lat;
    resolution.filters.anchorLng = anchor.lng;
  }

  const upcoming = queryEvents({ includePast: false, today });
  const profile = rankingProfile(viewer, {
    anchor,
    budgetMaxPaise:
      resolution.filters.maxPricePaise !== null && resolution.filters.maxPricePaise > 0
        ? resolution.filters.maxPricePaise
        : undefined,
  });

  const result = runSearch({
    events: upcoming,
    filters: resolution.filters,
    profile,
    anchor,
    today,
    sort: query.sort,
    page: query.page,
    pageSize: query.pageSize,
    savedIds: viewer.savedIds,
  });

  res.json({
    items: result.items,
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
    totalPages: result.totalPages,
    meta: {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      unknownDistanceExcluded: result.distanceExcluded,
      unknownPriceExcluded: result.priceExcluded,
      unknownTimeExcluded: result.timeExcluded,
      generalDiscovery: result.generalDiscovery,
      catalogueRefreshedAt: catalogueContext().meta.catalogue_refreshed_at ?? null,
      anchorLabel: anchor?.label ?? null,
      radiusKm: resolution.filters.radiusKm,
    },
    query: {
      text: query.q,
      chips: resolution.chips,
      ambiguities: [...new Set(resolution.ambiguities)],
      recognized: resolution.recognized,
      filters: resolution.filters,
    },
    facets: {
      categories: categoryCounts(upcoming),
    },
  });
});

eventsRouter.get("/recommendations", (req, res) => {
  const today = istDateString();
  const surface = req.query.surface === "festivals" ? "festivals" : "home";
  const viewer = loadViewer(req.user?.id ?? null);
  const anchor = viewer.anchor;
  const profile = rankingProfile(viewer, { anchor });
  const upcoming = queryEvents({ includePast: false, today });

  const rails = buildRails({ events: upcoming, profile, today, savedIds: viewer.savedIds }, surface);

  res.json({
    today,
    surface,
    rails,
    personalisation: {
      enabled: viewer.preferences?.personalizationEnabled ?? true,
      ready: isPersonalisationReady(viewer),
      reason: isPersonalisationReady(viewer)
        ? "Ranked with your chosen interests and recent activity."
        : viewer.userId
          ? "Add interests in onboarding to switch from general discovery to a personal ranking."
          : "Browsing as a guest: this is general discovery, not a personal match.",
    },
    catalogue: {
      refreshedAt: catalogueContext().meta.catalogue_refreshed_at ?? null,
      upcoming: upcoming.length,
    },
  });
});

eventsRouter.get("/calendar", (req, res) => {
  const today = istDateString();
  const monthParam = typeof req.query.month === "string" ? req.query.month : "";
  const month = /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : today.slice(0, 7);
  const from = `${month}-01`;
  const to = endOfMonth(from);

  const context = catalogueContext();
  const viewer = loadViewer(req.user?.id ?? null);
  const profile = rankingProfile(viewer, { anchor: viewer.anchor });
  const events = queryEvents({ includePast: false, today, statuses: ["published"] }).filter((event) => {
    const end = event.endDate ?? event.startDate;
    return event.startDate <= to && end >= from;
  });

  const days = new Map<string, EventCardData[]>();
  for (const event of events) {
    const start = event.startDate < from ? from : event.startDate;
    const end = (event.endDate ?? event.startDate) > to ? to : event.endDate ?? event.startDate;
    const cursor = new Date(`${start}T12:00:00Z`);
    const last = new Date(`${end}T12:00:00Z`);
    let guard = 0;
    while (cursor <= last && guard < 40) {
      const key = cursor.toISOString().slice(0, 10);
      const list = days.get(key) ?? [];
      list.push(toCard(event, fitFor(event, profile, today), viewer.savedIds.has(event.id), today));
      days.set(key, list);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      guard += 1;
    }
  }

  const previousMonth = shiftMonth(from, -1);
  const nextMonth = shiftMonth(from, 1);

  res.json({
    today,
    month,
    from,
    to,
    previousMonth,
    nextMonth,
    region: null,
    days: [...days.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, items]) => ({
        date,
        items: items.sort((a, b) => a.startDate.localeCompare(b.startDate)),
        publicEvents: items.filter((item) => item.eventType === "public_event").length,
        observances: items.filter((item) => item.eventType === "festival_observance").length,
      })),
    totals: {
      events: events.length,
      publicEvents: events.filter((event) => event.eventType === "public_event").length,
      observances: events.filter((event) => event.eventType === "festival_observance").length,
    },
    weekend: currentWeekend(today),
    states: context.states.length,
    themes: null,
  });
});

function shiftMonth(monthDate: string, delta: number): string {
  const [year, month] = monthDate.split("-").map(Number) as [number, number];
  const date = new Date(Date.UTC(year, month - 1 + delta, 1, 12));
  return date.toISOString().slice(0, 7);
}

eventsRouter.get("/events/:slug", (req, res) => {
  const today = istDateString();
  const slug = req.params.slug;
  const event = slug ? getEventBySlug(slug) : null;
  const viewer = loadViewer(req.user?.id ?? null);
  const isAdmin = req.user?.role === "admin";

  if (!event || (event.status !== "published" && !isAdmin)) {
    throw notFound("That event is not in the catalogue.");
  }

  const profile = rankingProfile(viewer, { anchor: viewer.anchor });
  const fit = fitFor(event, profile, today);

  if (viewer.userId && viewer.preferences?.historyEnabled && event.status === "published") {
    db.insert(interactions)
      .values({
        userId: viewer.userId,
        eventId: event.id,
        action: "view",
        createdAt: new Date().toISOString(),
        dedupeKey: `view:${viewer.userId}:${event.id}:${today}`,
      })
      .onConflictDoNothing({ target: interactions.dedupeKey })
      .run();
  }

  const upcoming = queryEvents({ includePast: false, today }).filter((entry) => entry.id !== event.id);
  const related = upcoming
    .filter((entry) => entry.category === event.category || entry.stateCode === event.stateCode)
    .slice(0, 12)
    .map((entry) => ({
      entry,
      fit: fitFor(entry, profile, today),
    }))
    .sort((a, b) => (b.fit.score ?? 0) - (a.fit.score ?? 0) || a.entry.startDate.localeCompare(b.entry.startDate))
    .slice(0, 4)
    .map(({ entry, fit: relatedFit }) =>
      toCard(entry, relatedFit, viewer.savedIds.has(entry.id), today),
    );

  res.json({
    today,
    event: toCard(event, fit, viewer.savedIds.has(event.id), today),
    related,
    booking: {
      state: bookingStateFor(event, today),
      seatsLeft:
        event.demoCapacity === null ? null : Math.max(0, event.demoCapacity - event.demoBooked),
      unitPricePaise: event.priceMinPaise ?? 0,
      simulated: true,
    },
  });
});

eventsRouter.post("/interactions", (req, res) => {
  const user = requireUser(req);
  const body = req.body as { eventId?: unknown; action?: unknown };
  const eventId = Number(body.eventId);
  const action = body.action;

  if (!Number.isInteger(eventId) || eventId <= 0) {
    throw new HttpError(400, "bad_event", "Choose a valid event.");
  }
  if (action !== "view" && action !== "dismiss") {
    throw new HttpError(400, "bad_action", "Only view and dismiss are accepted here.");
  }

  const preferences = loadViewer(user.id).preferences;
  if (!preferences?.historyEnabled) {
    res.status(202).json({ recorded: false, reason: "History is off in your preferences." });
    return;
  }

  const today = istDateString();
  db.insert(interactions)
    .values({
      userId: user.id,
      eventId,
      action,
      createdAt: new Date().toISOString(),
      dedupeKey: `${action}:${user.id}:${eventId}:${today}`,
    })
    .onConflictDoNothing({ target: interactions.dedupeKey })
    .run();

  res.status(202).json({ recorded: true });
});
