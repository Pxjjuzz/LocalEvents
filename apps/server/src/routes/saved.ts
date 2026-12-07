import { and, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { istDateString, type EventCardData } from "@led/shared";
import { db } from "../db/client.js";
import { interactions, savedEvents } from "../db/schema.js";
import { requireUser } from "../lib/auth.js";
import { queryEvents } from "../lib/catalogue.js";
import { badRequest, notFound } from "../lib/errors.js";
import { fitFor, toCard } from "../lib/search.js";
import { loadViewer, rankingProfile } from "../lib/viewer.js";

export const savedRouter: Router = Router();

savedRouter.use((req, _res, next) => {
  requireUser(req);
  next();
});

savedRouter.get("/saved", (req, res) => {
  const user = requireUser(req);
  const today = istDateString();
  const rows = db
    .select({ eventId: savedEvents.eventId, createdAt: savedEvents.createdAt })
    .from(savedEvents)
    .where(eq(savedEvents.userId, user.id))
    .orderBy(desc(savedEvents.createdAt))
    .all();

  if (rows.length === 0) {
    res.json({ items: [], total: 0, today });
    return;
  }

  const ids = rows.map((row) => row.eventId);
  const events = queryEvents({ includePast: true, today, ids, statuses: ["published", "cancelled", "archived"] });
  const byId = new Map(events.map((event) => [event.id, event]));
  const viewer = loadViewer(user.id);
  const profile = rankingProfile(viewer, { anchor: viewer.anchor });

  const items: { savedAt: string; card: EventCardData }[] = [];
  for (const row of rows) {
    const event = byId.get(row.eventId);
    if (!event) continue;
    items.push({
      savedAt: row.createdAt,
      card: toCard(event, fitFor(event, profile, today), true, today),
    });
  }

  res.json({ items, total: items.length, today });
});

savedRouter.post("/saved/:eventId", (req, res) => {
  const user = requireUser(req);
  const eventId = Number(req.params.eventId);
  if (!Number.isInteger(eventId) || eventId <= 0) throw badRequest("Choose a valid event.");

  const [event] = queryEvents({
    includePast: true,
    today: istDateString(),
    ids: [eventId],
    statuses: ["published"],
  });
  if (!event) throw notFound("That event is not available to save.");

  const now = new Date().toISOString();
  const result = db
    .insert(savedEvents)
    .values({ userId: user.id, eventId, createdAt: now })
    .onConflictDoNothing()
    .run();

  if (result.changes > 0) {
    db.insert(interactions)
      .values({
        userId: user.id,
        eventId,
        action: "save",
        createdAt: now,
        dedupeKey: `save:${user.id}:${eventId}`,
      })
      .onConflictDoNothing({ target: interactions.dedupeKey })
      .run();
  }

  res.status(200).json({ saved: true, eventId, changed: result.changes > 0 });
});

savedRouter.delete("/saved/:eventId", (req, res) => {
  const user = requireUser(req);
  const eventId = Number(req.params.eventId);
  if (!Number.isInteger(eventId) || eventId <= 0) throw badRequest("Choose a valid event.");

  const result = db
    .delete(savedEvents)
    .where(and(eq(savedEvents.userId, user.id), eq(savedEvents.eventId, eventId)))
    .run();

  if (result.changes > 0) {
    db.insert(interactions)
      .values({
        userId: user.id,
        eventId,
        action: "unsave",
        createdAt: new Date().toISOString(),
        dedupeKey: `unsave:${user.id}:${eventId}:${Date.now()}`,
      })
      .onConflictDoNothing({ target: interactions.dedupeKey })
      .run();
  }

  res.status(200).json({ saved: false, eventId, changed: result.changes > 0 });
});
