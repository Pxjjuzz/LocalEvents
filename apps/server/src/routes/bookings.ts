import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import { Router } from "express";
import { bookingCreateSchema, isEventPast, istDateString } from "@led/shared";
import { db } from "../db/client.js";
import { bookings, events, interactions } from "../db/schema.js";
import { requireUser } from "../lib/auth.js";
import { bookingReference } from "../lib/crypto.js";
import { HttpError, conflict, notFound } from "../lib/errors.js";
import { parseWith } from "../lib/validate.js";
import { queryEvents } from "../lib/catalogue.js";

export const bookingsRouter: Router = Router();

bookingsRouter.use((req, _res, next) => {
  requireUser(req);
  next();
});

interface BookingRowWithSlug {
  booking: typeof bookings.$inferSelect;
  slug: string;
  category: string;
  image: string | null;
  endDate: string | null;
}

function payload(row: BookingRowWithSlug, today: string) {
  const booking = row.booking;
  const past = isEventPast(booking.snapshotStartDate, row.endDate, today);
  return {
    id: booking.id,
    reference: booking.reference,
    eventId: booking.eventId,
    eventSlug: row.slug,
    category: row.category,
    image: row.image,
    title: booking.snapshotTitle,
    startDate: booking.snapshotStartDate,
    city: booking.snapshotCity,
    venue: booking.snapshotVenue,
    quantity: booking.quantity,
    unitPricePaise: booking.unitPricePaise,
    totalPaise: booking.totalPaise,
    status: booking.status,
    demo: true,
    createdAt: booking.createdAt,
    cancelledAt: booking.cancelledAt,
    canCancel: booking.status === "confirmed" && !past,
  };
}

function selectBooking(userId: number, id: number): BookingRowWithSlug | null {
  return (
    db
      .select({ booking: bookings, slug: events.slug, category: events.category, image: events.image, endDate: events.endDate })
      .from(bookings)
      .innerJoin(events, eq(bookings.eventId, events.id))
      .where(and(eq(bookings.id, id), eq(bookings.userId, userId)))
      .get() ?? null
  );
}

bookingsRouter.post("/bookings", (req, res) => {
  const user = requireUser(req);
  const today = istDateString();
  const input = parseWith(bookingCreateSchema, req.body);

  const existing = db
    .select({ id: bookings.id })
    .from(bookings)
    .where(and(eq(bookings.userId, user.id), eq(bookings.idempotencyKey, input.idempotencyKey)))
    .get();
  if (existing) {
    const row = selectBooking(user.id, existing.id);
    if (!row) throw notFound("Booking not found.");
    res.status(200).json({ booking: payload(row, today), idempotent: true });
    return;
  }

  const [event] = queryEvents({ includePast: true, today, ids: [input.eventId], statuses: ["published"] });
  if (!event) throw notFound("That event is not open for a demo booking.");
  if (isEventPast(event.startDate, event.endDate, today)) {
    throw conflict("This event has already finished.");
  }
  if (!event.demoBookingEnabled) {
    throw conflict("This event does not take demo bookings. The official organiser handles entry.");
  }

  const unitPricePaise = event.priceMinPaise ?? 0;
  const totalPaise = unitPricePaise * input.quantity;
  const now = new Date().toISOString();

  const created = db.transaction(() => {
    const updated = db
      .update(events)
      .set({ demoBooked: sql`${events.demoBooked} + ${input.quantity}`, updatedAt: now })
      .where(
        and(
          eq(events.id, event.id),
          eq(events.demoBookingEnabled, true),
          or(
            isNull(events.demoCapacity),
            sql`${events.demoBooked} + ${input.quantity} <= ${events.demoCapacity}`,
          ),
        ),
      )
      .run();

    if (updated.changes === 0) {
      throw conflict("The demo allocation for this event is full.");
    }

    let reference = "";
    let bookingId = 0;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      reference = bookingReference();
      try {
        const result = db
          .insert(bookings)
          .values({
            reference,
            userId: user.id,
            eventId: event.id,
            quantity: input.quantity,
            unitPricePaise,
            totalPaise,
            status: "confirmed",
            idempotencyKey: input.idempotencyKey,
            snapshotTitle: event.title,
            snapshotStartDate: event.startDate,
            snapshotCity: event.cityName,
            snapshotVenue: event.venue,
            demo: 1,
            createdAt: now,
          })
          .run();
        bookingId = Number(result.lastInsertRowid);
        break;
      } catch (error) {
        if (attempt === 4) throw error;
      }
    }
    if (!bookingId) throw new HttpError(500, "booking_failed", "Could not create the demo booking.");

    db.insert(interactions)
      .values({
        userId: user.id,
        eventId: event.id,
        action: "booking",
        createdAt: now,
        dedupeKey: `booking:${user.id}:${bookingId}`,
      })
      .onConflictDoNothing({ target: interactions.dedupeKey })
      .run();

    return bookingId;
  });

  const row = selectBooking(user.id, created);
  if (!row) throw notFound("Booking not found.");
  res.status(201).json({ booking: payload(row, today), idempotent: false });
});

bookingsRouter.get("/bookings", (req, res) => {
  const user = requireUser(req);
  const today = istDateString();
  const rows = db
    .select({ booking: bookings, slug: events.slug, category: events.category, image: events.image, endDate: events.endDate })
    .from(bookings)
    .innerJoin(events, eq(bookings.eventId, events.id))
    .where(eq(bookings.userId, user.id))
    .orderBy(desc(bookings.createdAt))
    .all();

  res.json({
    today,
    items: rows.map((row) => payload(row, today)),
    total: rows.length,
    note: "All bookings in this app are simulated for demonstration. No payment is taken and no seat is reserved with any organiser.",
  });
});

bookingsRouter.get("/bookings/:id", (req, res) => {
  const user = requireUser(req);
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound("Booking not found.");
  const row = selectBooking(user.id, id);
  if (!row) throw notFound("Booking not found.");
  res.json({ today: istDateString(), booking: payload(row, istDateString()) });
});

bookingsRouter.post("/bookings/:id/cancel", (req, res) => {
  const user = requireUser(req);
  const today = istDateString();
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw notFound("Booking not found.");

  const row = selectBooking(user.id, id);
  if (!row) throw notFound("Booking not found.");
  if (row.booking.status === "cancelled") {
    res.json({ booking: payload(row, today), cancelled: true, changed: false });
    return;
  }

  const now = new Date().toISOString();
  db.transaction(() => {
    db.update(bookings)
      .set({ status: "cancelled", cancelledAt: now })
      .where(and(eq(bookings.id, id), eq(bookings.userId, user.id)))
      .run();
    db.update(events)
      .set({ demoBooked: sql`max(0, ${events.demoBooked} - ${row.booking.quantity})` })
      .where(eq(events.id, row.booking.eventId))
      .run();
    db.insert(interactions)
      .values({
        userId: user.id,
        eventId: row.booking.eventId,
        action: "cancel_booking",
        createdAt: now,
        dedupeKey: `cancel:${user.id}:${id}`,
      })
      .onConflictDoNothing({ target: interactions.dedupeKey })
      .run();
  });

  const updated = selectBooking(user.id, id);
  if (!updated) throw notFound("Booking not found.");
  res.json({ booking: payload(updated, today), cancelled: true, changed: true });
});
