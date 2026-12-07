import { and, desc, eq, gte, sql } from "drizzle-orm";
import { Router } from "express";
import {
  eventInputSchema,
  eventStatusUpdateSchema,
  importCommitSchema,
  importPreviewSchema,
  istDateString,
  type EventStatus,
} from "@led/shared";
import { db } from "../db/client.js";
import {
  adminAudit,
  bookings,
  eventSources,
  events,
  interactions,
  savedEvents,
  users,
} from "../db/schema.js";
import { requireAdmin } from "../lib/auth.js";
import { queryEvents, getCatalogueMeta, countEventsByStatus } from "../lib/catalogue.js";
import { createEvent, slugExists, updateEvent } from "../lib/event-write.js";
import { conflict, notFound } from "../lib/errors.js";
import { parseWith } from "../lib/validate.js";

export const adminRouter: Router = Router();

adminRouter.use((req, _res, next) => {
  requireAdmin(req);
  next();
});

function audit(
  actorId: number,
  action: string,
  entityType: string,
  entityId: string | number | null,
  summary: string,
): void {
  db.insert(adminAudit)
    .values({
      actorId,
      action,
      entityType,
      entityId: entityId === null ? null : String(entityId),
      summary,
      createdAt: new Date().toISOString(),
    })
    .run();
}

adminRouter.get("/overview", (_req, res) => {
  const today = istDateString();
  const statusCounts = countEventsByStatus();
  const value = (statement: { get: () => { value: number } | undefined }): number => statement.get()?.value ?? 0;

  const upcoming =
    db
      .select({ value: sql<number>`count(*)` })
      .from(events)
      .where(and(eq(events.status, "published"), gte(sql`COALESCE(${events.endDate}, ${events.startDate})`, today)))
      .get()?.value ?? 0;

  const confirmed = db
    .select({ value: sql<number>`count(*)`, seats: sql<number>`COALESCE(SUM(${bookings.quantity}), 0)` })
    .from(bookings)
    .where(eq(bookings.status, "confirmed"))
    .get();

  const recentAudit = db
    .select({
      id: adminAudit.id,
      action: adminAudit.action,
      entityType: adminAudit.entityType,
      entityId: adminAudit.entityId,
      summary: adminAudit.summary,
      createdAt: adminAudit.createdAt,
      actor: users.username,
    })
    .from(adminAudit)
    .leftJoin(users, eq(adminAudit.actorId, users.id))
    .orderBy(desc(adminAudit.createdAt))
    .limit(10)
    .all();

  res.json({
    today,
    counts: {
      users: value(db.select({ value: sql<number>`count(*)` }).from(users)),
      admins: value(db.select({ value: sql<number>`count(*)` }).from(users).where(eq(users.role, "admin"))),
      events: Object.values(statusCounts).reduce((sum, item) => sum + item, 0),
      published: statusCounts.published ?? 0,
      draft: statusCounts.draft ?? 0,
      cancelled: statusCounts.cancelled ?? 0,
      archived: statusCounts.archived ?? 0,
      upcoming,
      saved: value(db.select({ value: sql<number>`count(*)` }).from(savedEvents)),
      interactions: value(db.select({ value: sql<number>`count(*)` }).from(interactions)),
      sources: value(db.select({ value: sql<number>`count(*)` }).from(eventSources)),
      bookings: value(db.select({ value: sql<number>`count(*)` }).from(bookings)),
      confirmedBookings: Number(confirmed?.value ?? 0),
      seatsReserved: Number(confirmed?.seats ?? 0),
    },
    catalogue: getCatalogueMeta(),
    recentAudit,
  });
});

adminRouter.get("/events", (req, res) => {
  const today = istDateString();
  const statusParam = typeof req.query.status === "string" ? req.query.status : "";
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

  const statuses: EventStatus[] =
    statusParam === "draft" || statusParam === "published" || statusParam === "cancelled" || statusParam === "archived"
      ? [statusParam]
      : ["draft", "published", "cancelled", "archived"];

  const rows = queryEvents({ includePast: true, today, statuses });
  const filtered = q
    ? rows.filter((event) =>
        [event.title, event.slug, event.cityName ?? "", event.stateName, event.category]
          .join(" ")
          .toLowerCase()
          .includes(q),
      )
    : rows;

  res.json({ today, total: filtered.length, items: filtered });
});

adminRouter.post("/events", (req, res) => {
  const admin = requireAdmin(req);
  const input = parseWith(eventInputSchema, req.body);
  const id = createEvent(input);

  audit(admin.id, "event.create", "event", id, `Created â€œ${input.title}â€ (${input.status ?? "draft"}).`);
  res.status(201).json({ id, event: queryEvents({ includePast: true, today: istDateString(), ids: [id], statuses: ["draft", "published", "cancelled", "archived"] })[0] ?? null });
});

adminRouter.patch("/events/:id", (req, res) => {
  const admin = requireAdmin(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound("Event not found.");

  const [existing] = queryEvents({ includePast: true, today: istDateString(), ids: [id], statuses: ["draft", "published", "cancelled", "archived"] });
  if (!existing) throw notFound("Event not found.");

  const merged = parseWith(eventInputSchema, {
    title: existing.title,
    slug: existing.slug,
    summary: existing.summary,
    description: existing.description,
    category: existing.category,
    eventType: existing.eventType,
    venue: existing.venue,
    cityId: existing.cityId,
    stateCode: existing.stateCode,
    latitude: existing.latitude,
    longitude: existing.longitude,
    startDate: existing.startDate,
    endDate: existing.endDate,
    startTime: existing.startTime,
    endTime: existing.endTime,
    timePrecision: existing.timePrecision,
    priceMinPaise: existing.priceMinPaise,
    priceMaxPaise: existing.priceMaxPaise,
    officialUrl: existing.officialUrl,
    image: existing.image,
    imageKind: existing.imageKind,
    imageCredit: existing.imageCredit,
    status: existing.status,
    verifiedAt: existing.verifiedAt,
    tags: existing.tags,
    sources: existing.sources.map((source) => ({
      url: source.url,
      publisher: source.publisher,
      verifiedAt: source.verifiedAt,
      supports: source.supports,
      notes: source.notes,
    })),
    demoBookingEnabled: existing.demoBookingEnabled,
    demoCapacity: existing.demoCapacity,
    ...(req.body as Record<string, unknown>),
  });

  if (merged.slug !== existing.slug) {
    const duplicate = db.select({ id: events.id }).from(events).where(eq(events.slug, merged.slug)).get();
    if (duplicate && duplicate.id !== id) throw conflict("An event with that slug already exists.");
  }

  const now = new Date().toISOString();
  updateEvent(id, merged, {
    demoBooked: existing.demoBooked,
    createdAt: existing.createdAt,
    publishedAt: existing.publishedAt,
  });

  audit(admin.id, "event.update", "event", id, `Updated â€œ${merged.title}â€.`);
  res.json({ event: queryEvents({ includePast: true, today: istDateString(), ids: [id], statuses: ["draft", "published", "cancelled", "archived"] })[0] ?? null });
});

adminRouter.post("/events/:id/status", (req, res) => {
  const admin = requireAdmin(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound("Event not found.");
  const input = parseWith(eventStatusUpdateSchema, req.body);
  const [existing] = queryEvents({ includePast: true, today: istDateString(), ids: [id], statuses: ["draft", "published", "cancelled", "archived"] });
  if (!existing) throw notFound("Event not found.");

  const now = new Date().toISOString();
  db.update(events)
    .set({
      status: input.status,
      publishedAt: input.status === "published" ? existing.publishedAt ?? now : existing.publishedAt,
      updatedAt: now,
    })
    .where(eq(events.id, id))
    .run();

  audit(admin.id, "event.status", "event", id, `Moved â€œ${existing.title}â€ to ${input.status}.`);
  res.json({ event: queryEvents({ includePast: true, today: istDateString(), ids: [id], statuses: ["draft", "published", "cancelled", "archived"] })[0] ?? null });
});

adminRouter.get("/sources", (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
  const rows = db
    .select({
      id: eventSources.id,
      eventId: eventSources.eventId,
      slug: events.slug,
      title: events.title,
      status: events.status,
      url: eventSources.url,
      publisher: eventSources.publisher,
      verifiedAt: eventSources.verifiedAt,
      supports: eventSources.supports,
      notes: eventSources.notes,
    })
    .from(eventSources)
    .innerJoin(events, eq(eventSources.eventId, events.id))
    .orderBy(desc(eventSources.verifiedAt))
    .all();

  const items = q
    ? rows.filter((row) =>
        [row.title, row.slug, row.publisher, row.url].join(" ").toLowerCase().includes(q),
      )
    : rows;

  res.json({
    total: items.length,
    items: items.map((row) => ({
      ...row,
      supports: row.supports,
    })),
  });
});

adminRouter.get("/bookings", (req, res) => {
  const status = typeof req.query.status === "string" && req.query.status === "cancelled" ? "cancelled" : typeof req.query.status === "string" && req.query.status === "confirmed" ? "confirmed" : null;
  const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

  const rows = db
    .select({
      booking: bookings,
      slug: events.slug,
      endDate: events.endDate,
      username: users.username,
      email: users.email,
    })
    .from(bookings)
    .innerJoin(events, eq(bookings.eventId, events.id))
    .innerJoin(users, eq(bookings.userId, users.id))
    .orderBy(desc(bookings.createdAt))
    .all();

  const items = rows
    .filter((row) => (status ? row.booking.status === status : true))
    .filter((row) =>
      q
        ? [row.booking.reference, row.booking.snapshotTitle, row.username, row.email]
            .join(" ")
            .toLowerCase()
            .includes(q)
        : true,
    )
    .map((row) => ({
      ...row.booking,
      eventSlug: row.slug,
      username: row.username,
      email: row.email,
    }));

  res.json({ total: items.length, items });
});

adminRouter.post("/bookings/:id/cancel", (req, res) => {
  const admin = requireAdmin(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound("Booking not found.");
  const row = db.select().from(bookings).where(eq(bookings.id, id)).get();
  if (!row) throw notFound("Booking not found.");
  if (row.status === "cancelled") {
    res.json({ booking: row, changed: false });
    return;
  }
  const now = new Date().toISOString();
  db.transaction(() => {
    db.update(bookings).set({ status: "cancelled", cancelledAt: now }).where(eq(bookings.id, id)).run();
    db.update(events)
      .set({ demoBooked: sql`max(0, ${events.demoBooked} - ${row.quantity})` })
      .where(eq(events.id, row.eventId))
      .run();
  });
  const reason = typeof (req.body as { reason?: unknown }).reason === "string" ? (req.body as { reason: string }).reason : "";
  audit(admin.id, "booking.cancel", "booking", id, `Cancelled ${row.reference}${reason ? `: ${reason}` : "."}`);
  res.json({ booking: { ...row, status: "cancelled", cancelledAt: now }, changed: true });
});

adminRouter.get("/audit", (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 60));
  const rows = db
    .select({
      id: adminAudit.id,
      action: adminAudit.action,
      entityType: adminAudit.entityType,
      entityId: adminAudit.entityId,
      summary: adminAudit.summary,
      createdAt: adminAudit.createdAt,
      actor: users.username,
    })
    .from(adminAudit)
    .leftJoin(users, eq(adminAudit.actorId, users.id))
    .orderBy(desc(adminAudit.createdAt))
    .limit(limit)
    .all();
  res.json({ items: rows });
});

adminRouter.get("/users", (req, res) => {
  const rows = db
    .select({
      id: users.id,
      email: users.email,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      createdAt: users.createdAt,
      savedCount: sql<number>`(SELECT COUNT(*) FROM saved_events WHERE saved_events.user_id = ${users.id})`,
      bookingCount: sql<number>`(SELECT COUNT(*) FROM bookings WHERE bookings.user_id = ${users.id})`,
    })
    .from(users)
    .orderBy(desc(users.createdAt))
    .all();
  res.json({ total: rows.length, items: rows });
});

adminRouter.get("/import/template", (_req, res) => {
  res.json({
    note: "Replace the placeholder values. Every record needs at least one source you actually opened and a matching verifiedAt timestamp.",
    record: {
      title: "Example event title",
      slug: "example-event-2027",
      summary: "One or two factual sentences about the event.",
      description: "A longer factual description. Do not invent dates, prices or venues.",
      category: "Culture",
      eventType: "public_event",
      venue: "Example venue",
      cityId: 1,
      stateCode: "KA",
      latitude: 12.9716,
      longitude: 77.5946,
      startDate: "2027-02-01",
      endDate: "2027-02-03",
      startTime: null,
      endTime: null,
      timePrecision: "date",
      priceMinPaise: null,
      priceMaxPaise: null,
      officialUrl: "https://example.com/event",
      image: "/images/categories/culture.svg",
      imageKind: "representative_artwork",
      imageCredit: "Representative category artwork drawn for this project.",
      status: "draft",
      verifiedAt: "2026-12-07T13:00:00.000Z",
      tags: ["Example"],
      sources: [
        {
          url: "https://example.com/event",
          publisher: "Example publisher",
          verifiedAt: "2026-12-07T13:00:00.000Z",
          supports: ["dates", "venue"],
          notes: "Opened and checked on 2026-12-07.",
        },
      ],
      demoBookingEnabled: false,
      demoCapacity: null,
    },
  });
});

adminRouter.post("/import/preview", (req, res) => {
  const input = parseWith(importPreviewSchema, req.body);
  const existingSlugs = new Set(db.select({ slug: events.slug }).from(events).all().map((row) => row.slug));

  const results = input.records.map((record, index) => {
    const parsed = eventInputSchema.safeParse(record);
    if (!parsed.success) {
      return {
        index,
        ok: false as const,
        errors: Object.entries(parsed.error.flatten().fieldErrors).map(
          ([field, messages]) => `${field}: ${(messages ?? []).join(", ")}`,
        ),
      };
    }
    return {
      index,
      ok: true as const,
      slug: parsed.data.slug,
      title: parsed.data.title,
      duplicate: existingSlugs.has(parsed.data.slug),
      warnings:
        parsed.data.eventType === "festival_observance" && parsed.data.venue
          ? ["Observances should not claim a venue unless the source names one."]
          : [],
    };
  });

  res.json({
    total: results.length,
    valid: results.filter((result) => result.ok).length,
    invalid: results.filter((result) => !result.ok).length,
    duplicates: results.filter((result) => result.ok && result.duplicate).length,
    results,
  });
});

adminRouter.post("/import/commit", (req, res) => {
  const admin = requireAdmin(req);
  const input = parseWith(importCommitSchema, req.body);
  const existingSlugs = new Set(db.select({ slug: events.slug }).from(events).all().map((row) => row.slug));

  const inserted: string[] = [];
  const skipped: { index: number; reason: string }[] = [];

  for (const [index, record] of input.records.entries()) {
    const parsed = eventInputSchema.safeParse(record);
    if (!parsed.success) {
      skipped.push({ index, reason: "Validation failed." });
      continue;
    }
    if (existingSlugs.has(parsed.data.slug)) {
      skipped.push({ index, reason: `Slug ${parsed.data.slug} already exists.` });
      continue;
    }
    createEvent(parsed.data);
    existingSlugs.add(parsed.data.slug);
    inserted.push(parsed.data.slug);
  }

  audit(
    admin.id,
    "event.import",
    "event",
    null,
    `Imported ${inserted.length} record(s), skipped ${skipped.length}.`,
  );

  res.json({
    inserted,
    skipped,
    summary: { inserted: inserted.length, skipped: skipped.length },
  });
});
