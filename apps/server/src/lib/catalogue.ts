import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Category, CityRef, EventRecord, EventSource, EventStatus, StateRef } from "@led/shared";
import { db } from "../db/client.js";
import { catalogueMeta, cities, eventSources, eventTags, events, states } from "../db/schema.js";

function parseJsonArray(value: unknown): string[] {
  if (Array.isArray(value)) return value as string[];
  if (typeof value !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function loadStates(): StateRef[] {
  return db
    .select()
    .from(states)
    .orderBy(asc(states.name))
    .all()
    .map((row) => ({
      code: row.code,
      name: row.name,
      type: row.type,
      aliases: parseJsonArray(row.aliases),
    }));
}

export function loadCities(): CityRef[] {
  const stateNames = new Map(loadStates().map((state) => [state.code, state.name]));
  return db
    .select()
    .from(cities)
    .orderBy(asc(cities.name))
    .all()
    .map((row) => ({
      id: row.id,
      name: row.name,
      stateCode: row.stateCode,
      stateName: stateNames.get(row.stateCode) ?? row.stateCode,
      latitude: row.latitude,
      longitude: row.longitude,
      aliases: parseJsonArray(row.aliases),
    }));
}

export function knownTags(): string[] {
  return db
    .select({ tag: eventTags.tag })
    .from(eventTags)
    .groupBy(eventTags.tag)
    .orderBy(asc(eventTags.tag))
    .all()
    .map((row) => row.tag);
}

export function getCatalogueMeta(): Record<string, string> {
  const rows = db.select().from(catalogueMeta).all();
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export interface EventQueryOptions {
  statuses?: EventStatus[];
  includePast: boolean;
  today: string;
  slugs?: string[];
  ids?: number[];
}

const baseSelection = {
  event: events,
  stateName: states.name,
  cityName: cities.name,
};

interface JoinedEventRow {
  event: typeof events.$inferSelect;
  stateName: string;
  cityName: string | null;
}

function rowToRecord(
  row: JoinedEventRow,
  tags: string[],
  sources: EventSource[],
): EventRecord {
  const event = row.event;
  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    summary: event.summary,
    description: event.description,
    category: event.category as Category,
    eventType: event.eventType,
    venue: event.venue,
    cityId: event.cityId,
    cityName: row.cityName,
    stateCode: event.stateCode,
    stateName: row.stateName,
    latitude: event.latitude,
    longitude: event.longitude,
    startDate: event.startDate,
    endDate: event.endDate,
    startTime: event.startTime,
    endTime: event.endTime,
    timePrecision: event.timePrecision,
    timezone: "Asia/Kolkata",
    priceMinPaise: event.priceMinPaise,
    priceMaxPaise: event.priceMaxPaise,
    currency: "INR",
    officialUrl: event.officialUrl,
    image: event.image,
    imageKind: event.imageKind,
    imageCredit: event.imageCredit,
    status: event.status,
    verifiedAt: event.verifiedAt,
    publishedAt: event.publishedAt,
    demoBookingEnabled: event.demoBookingEnabled,
    demoCapacity: event.demoCapacity,
    demoBooked: event.demoBooked,
    tags,
    sources,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

export function queryEvents(options: EventQueryOptions): EventRecord[] {
  const statuses = options.statuses ?? ["published"];
  const conditions = [inArray(events.status, statuses)];
  if (!options.includePast) {
    conditions.push(sql`COALESCE(${events.endDate}, ${events.startDate}) >= ${options.today}`);
  }
  if (options.slugs?.length) conditions.push(inArray(events.slug, options.slugs));
  if (options.ids?.length) conditions.push(inArray(events.id, options.ids));

  const rows = db
    .select(baseSelection)
    .from(events)
    .innerJoin(states, eq(events.stateCode, states.code))
    .leftJoin(cities, eq(events.cityId, cities.id))
    .where(and(...conditions))
    .orderBy(asc(events.startDate), asc(events.id))
    .all();

  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.event.id);

  const tagRows = db.select().from(eventTags).where(inArray(eventTags.eventId, ids)).all();
  const tagsByEvent = new Map<number, string[]>();
  for (const row of tagRows) {
    const list = tagsByEvent.get(row.eventId) ?? [];
    list.push(row.tag);
    tagsByEvent.set(row.eventId, list);
  }

  const sourceRows = db
    .select()
    .from(eventSources)
    .where(inArray(eventSources.eventId, ids))
    .orderBy(asc(eventSources.id))
    .all();
  const sourcesByEvent = new Map<number, EventSource[]>();
  for (const row of sourceRows) {
    const list = sourcesByEvent.get(row.eventId) ?? [];
    list.push({
      id: row.id,
      url: row.url,
      publisher: row.publisher,
      verifiedAt: row.verifiedAt,
      supports: parseJsonArray(row.supports),
      notes: row.notes,
    });
    sourcesByEvent.set(row.eventId, list);
  }

  return rows.map((row) =>
    rowToRecord(row, tagsByEvent.get(row.event.id) ?? [], sourcesByEvent.get(row.event.id) ?? []),
  );
}

export function getEventBySlug(slug: string): EventRecord | null {
  const rows = db
    .select(baseSelection)
    .from(events)
    .innerJoin(states, eq(events.stateCode, states.code))
    .leftJoin(cities, eq(events.cityId, cities.id))
    .where(eq(events.slug, slug))
    .limit(1)
    .all();
  const row = rows[0];
  if (!row) return null;

  const tags = db.select().from(eventTags).where(eq(eventTags.eventId, row.event.id)).all();
  const sources = db
    .select()
    .from(eventSources)
    .where(eq(eventSources.eventId, row.event.id))
    .orderBy(asc(eventSources.id))
    .all();

  return rowToRecord(
    row,
    tags.map((entry) => entry.tag).sort((a, b) => a.localeCompare(b)),
    sources.map((entry) => ({
      id: entry.id,
      url: entry.url,
      publisher: entry.publisher,
      verifiedAt: entry.verifiedAt,
      supports: parseJsonArray(entry.supports),
      notes: entry.notes,
    })),
  );
}

export function refreshCatalogueMeta(now: string): void {
  db.insert(catalogueMeta)
    .values({ key: "last_read_at", value: now })
    .onConflictDoUpdate({ target: catalogueMeta.key, set: { value: now } })
    .run();
}

export function countEventsByStatus(): Record<string, number> {
  const rows = db
    .select({ status: events.status, count: sql<number>`count(*)` })
    .from(events)
    .groupBy(events.status)
    .all();
  return Object.fromEntries(rows.map((row) => [row.status, Number(row.count)]));
}
