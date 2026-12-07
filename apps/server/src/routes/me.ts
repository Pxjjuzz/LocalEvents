import { eq } from "drizzle-orm";
import { Router } from "express";
import {
  interestsUpdateSchema,
  preferencesSchema,
  profileUpdateSchema,
} from "@led/shared";
import { db } from "../db/client.js";
import { bookings, interactions, savedEvents, userInterests, userPreferences, userTagWeights, users } from "../db/schema.js";
import { requireUser } from "../lib/auth.js";
import { HttpError } from "../lib/errors.js";
import { parseWith } from "../lib/validate.js";
import { loadCities } from "../lib/catalogue.js";
import { defaultPreferences, loadPreferences } from "../lib/viewer.js";
import { profilePayload } from "./auth.js";

export const meRouter: Router = Router();

meRouter.use((req, _res, next) => {
  requireUser(req);
  next();
});

meRouter.patch("/profile", (req, res) => {
  const user = requireUser(req);
  const input = parseWith(profileUpdateSchema, req.body);
  if (!input.displayName) {
    throw new HttpError(400, "nothing_to_update", "Add a display name to save.");
  }
  db.update(users)
    .set({ displayName: input.displayName, updatedAt: new Date().toISOString() })
    .where(eq(users.id, user.id))
    .run();
  res.json({ user: profilePayload(user.id) });
});

meRouter.put("/preferences", (req, res) => {
  const user = requireUser(req);
  const input = parseWith(preferencesSchema, req.body);
  const current = loadPreferences(user.id);
  const next = { ...defaultPreferences(), ...current, ...input };

  if (next.cityId !== null) {
    const city = loadCities().find((entry) => entry.id === next.cityId);
    if (!city) throw new HttpError(400, "bad_city", "That city is not in the list.");
    if (!input.stateCode) next.stateCode = city.stateCode;
  }
  if (next.stateCode !== null && !/^[A-Z]{2}$/.test(next.stateCode)) {
    throw new HttpError(400, "bad_state", "Choose a state from the list.");
  }

  const now = new Date().toISOString();
  const values = {
    userId: user.id,
    cityId: next.cityId,
    stateCode: next.stateCode,
    budgetMaxPaise: next.budgetMaxPaise,
    radiusKm: next.radiusKm,
    schedule: next.schedule,
    theme: next.theme,
    personalizationEnabled: next.personalizationEnabled,
    historyEnabled: next.historyEnabled,
    useApproxLocation: next.useApproxLocation,
    approxLat: next.approxLat,
    approxLng: next.approxLng,
    updatedAt: now,
  };

  db.insert(userPreferences)
    .values(values)
    .onConflictDoUpdate({ target: userPreferences.userId, set: values })
    .run();

  res.json({ user: profilePayload(user.id) });
});

meRouter.put("/interests", (req, res) => {
  const user = requireUser(req);
  const input = parseWith(interestsUpdateSchema, req.body);

  const seen = new Set<string>();
  for (const interest of input.interests) {
    if (seen.has(interest.category)) {
      throw new HttpError(400, "duplicate_category", "Each interest appears once.");
    }
    seen.add(interest.category);
  }

  const write = () => {
    db.transaction(() => {
      db.delete(userInterests).where(eq(userInterests.userId, user.id)).run();
      for (const interest of input.interests) {
        if (interest.weight <= 0) continue;
        db.insert(userInterests)
          .values({ userId: user.id, category: interest.category, weight: interest.weight })
          .run();
      }
      if (input.tagWeights) {
        db.delete(userTagWeights).where(eq(userTagWeights.userId, user.id)).run();
        for (const tag of input.tagWeights) {
          if (tag.weight <= 0) continue;
          db.insert(userTagWeights)
            .values({
              userId: user.id,
              tagNormalized: tag.tag.toLowerCase(),
              tagLabel: tag.tag,
              weight: tag.weight,
            })
            .run();
        }
      }
    });
  };
  write();

  res.json({ user: profilePayload(user.id) });
});

meRouter.delete("/history", (req, res) => {
  const user = requireUser(req);
  const removed = db.delete(interactions).where(eq(interactions.userId, user.id)).run().changes;
  res.json({ removed, message: "Behaviour history cleared. Saved events and bookings are unchanged." });
});

meRouter.get("/export", (req, res) => {
  const user = requireUser(req);
  const profile = profilePayload(user.id);
  const saved = db.select().from(savedEvents).where(eq(savedEvents.userId, user.id)).all();
  const bookingRows = db.select().from(bookings).where(eq(bookings.userId, user.id)).all();
  const interactionRows = db.select().from(interactions).where(eq(interactions.userId, user.id)).all();

  res.setHeader("Content-Disposition", 'attachment; filename="local-events-india-export.json"');
  res.json({
    exportedAt: new Date().toISOString(),
    note: "This export contains only data stored on this machine for your account.",
    profile,
    savedEventIds: saved.map((row) => row.eventId),
    bookings: bookingRows,
    interactionCount: interactionRows.length,
  });
});
