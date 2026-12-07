import { eq } from "drizzle-orm";
import type { EventInput } from "@led/shared";
import { db } from "../db/client.js";
import { eventSources, eventTags, events } from "../db/schema.js";
import { conflict } from "./errors.js";

export const DEFAULT_IMAGE: Record<string, string> = {
  Music: "/images/categories/music.svg",
  Festival: "/images/categories/festival.svg",
  Food: "/images/categories/food.svg",
  Art: "/images/categories/art.svg",
  Culture: "/images/categories/culture.svg",
  Tech: "/images/categories/tech.svg",
  Family: "/images/categories/family.svg",
  Sports: "/images/categories/sports.svg",
  Comedy: "/images/categories/comedy.svg",
  Literature: "/images/categories/literature.svg",
  Film: "/images/categories/film.svg",
  Wellness: "/images/categories/wellness.svg",
};

export function assertCityExists(cityId: number | null | undefined): void {
  if (cityId === null || cityId === undefined) return;
  const row = db.$client.prepare("SELECT 1 FROM cities WHERE id = ?").get(cityId);
  if (!row) throw conflict("That city id does not exist.");
}

export function eventValues(input: EventInput, now: string, demoBooked = 0) {
  if (!/^[A-Z]{2}$/.test(input.stateCode)) {
    throw conflict("Use a two-letter state code.");
  }
  assertCityExists(input.cityId);
  const status = input.status ?? "draft";
  return {
    title: input.title,
    slug: input.slug,
    summary: input.summary,
    description: input.description,
    category: input.category,
    eventType: input.eventType,
    venue: input.venue ?? null,
    cityId: input.cityId ?? null,
    stateCode: input.stateCode,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    startDate: input.startDate,
    endDate: input.endDate ?? null,
    startTime: input.startTime ?? null,
    endTime: input.endTime ?? null,
    timePrecision: input.timePrecision,
    timezone: "Asia/Kolkata",
    priceMinPaise: input.priceMinPaise ?? null,
    priceMaxPaise: input.priceMaxPaise ?? null,
    currency: "INR",
    officialUrl: input.officialUrl ?? null,
    image: input.image ?? DEFAULT_IMAGE[input.category] ?? null,
    imageKind: input.imageKind ?? "representative_artwork",
    imageCredit: input.imageCredit ?? "Representative category artwork drawn for this project.",
    status,
    verifiedAt: input.verifiedAt,
    publishedAt: status === "published" ? now : null,
    demoBookingEnabled: input.demoBookingEnabled ?? false,
    demoCapacity: input.demoCapacity ?? null,
    demoBooked,
    createdAt: now,
    updatedAt: now,
  };
}

export function replaceTagsAndSources(
  eventId: number,
  tags: string[] | undefined,
  sources: EventInput["sources"],
): void {
  db.delete(eventTags).where(eq(eventTags.eventId, eventId)).run();
  for (const tag of [...new Set(tags ?? [])]) {
    db.insert(eventTags).values({ eventId, tag }).run();
  }
  db.delete(eventSources).where(eq(eventSources.eventId, eventId)).run();
  for (const source of sources) {
    db.insert(eventSources)
      .values({
        eventId,
        url: source.url,
        publisher: source.publisher,
        verifiedAt: source.verifiedAt,
        supports: source.supports,
        notes: source.notes ?? null,
      })
      .run();
  }
}

export function slugExists(slug: string): boolean {
  return Boolean(db.select({ id: events.id }).from(events).where(eq(events.slug, slug)).get());
}

export function createEvent(input: EventInput): number {
  if (slugExists(input.slug)) throw conflict(`An event with slug “${input.slug}” already exists.`);
  const now = new Date().toISOString();
  return db.transaction(() => {
    const result = db.insert(events).values(eventValues(input, now)).run();
    const id = Number(result.lastInsertRowid);
    replaceTagsAndSources(id, input.tags, input.sources);
    return id;
  });
}

export function updateEvent(
  id: number,
  input: EventInput,
  existing: { demoBooked: number; createdAt: string; publishedAt: string | null },
): void {
  const now = new Date().toISOString();
  db.transaction(() => {
    db.update(events)
      .set({
        ...eventValues(input, now, existing.demoBooked),
        createdAt: existing.createdAt,
        publishedAt: input.status === "published" ? existing.publishedAt ?? now : null,
        updatedAt: now,
      })
      .where(eq(events.id, id))
      .run();
    replaceTagsAndSources(id, input.tags, input.sources);
  });
}
