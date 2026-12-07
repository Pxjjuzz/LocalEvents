import { and, desc, eq } from "drizzle-orm";
import {
  buildBehaviourProfile,
  type Anchor,
  type BehaviourProfile,
  type Category,
  type RankingProfile,
  type SchedulePreference,
} from "@led/shared";
import { db } from "../db/client.js";
import { eventTags, events, interactions, savedEvents, userInterests, userPreferences, userTagWeights, bookings } from "../db/schema.js";
import { loadCities } from "./catalogue.js";

export interface StoredPreferences {
  cityId: number | null;
  stateCode: string | null;
  budgetMaxPaise: number | null;
  radiusKm: number | null;
  schedule: SchedulePreference;
  theme: "dark" | "light";
  personalizationEnabled: boolean;
  historyEnabled: boolean;
  useApproxLocation: boolean;
  approxLat: number | null;
  approxLng: number | null;
}

export interface Viewer {
  userId: number | null;
  preferences: StoredPreferences | null;
  interests: { category: Category; weight: number }[];
  tagWeights: { tag: string; weight: number }[];
  savedIds: Set<number>;
  bookedEventIds: Set<number>;
  behaviour: BehaviourProfile;
  anchor: Anchor | null;
}

export function defaultPreferences(): StoredPreferences {
  return {
    cityId: null,
    stateCode: null,
    budgetMaxPaise: null,
    radiusKm: null,
    schedule: "any",
    theme: "dark",
    personalizationEnabled: true,
    historyEnabled: true,
    useApproxLocation: false,
    approxLat: null,
    approxLng: null,
  };
}

export function loadPreferences(userId: number): StoredPreferences {
  const row = db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).get();
  if (!row) return defaultPreferences();
  return {
    cityId: row.cityId,
    stateCode: row.stateCode,
    budgetMaxPaise: row.budgetMaxPaise,
    radiusKm: row.radiusKm,
    schedule: row.schedule,
    theme: row.theme,
    personalizationEnabled: row.personalizationEnabled,
    historyEnabled: row.historyEnabled,
    useApproxLocation: row.useApproxLocation,
    approxLat: row.approxLat,
    approxLng: row.approxLng,
  };
}

export function loadInterests(userId: number): { category: Category; weight: number }[] {
  return db
    .select({ category: userInterests.category, weight: userInterests.weight })
    .from(userInterests)
    .where(eq(userInterests.userId, userId))
    .orderBy(desc(userInterests.weight))
    .all()
    .map((row) => ({ category: row.category as Category, weight: row.weight }));
}

export function loadTagWeights(userId: number): { tag: string; weight: number }[] {
  return db
    .select({ tag: userTagWeights.tagLabel, weight: userTagWeights.weight })
    .from(userTagWeights)
    .where(eq(userTagWeights.userId, userId))
    .orderBy(desc(userTagWeights.weight))
    .all();
}

export function loadSavedIds(userId: number): Set<number> {
  return new Set(
    db
      .select({ eventId: savedEvents.eventId })
      .from(savedEvents)
      .where(eq(savedEvents.userId, userId))
      .all()
      .map((row) => row.eventId),
  );
}

export function loadBookedEventIds(userId: number): Set<number> {
  return new Set(
    db
      .select({ eventId: bookings.eventId })
      .from(bookings)
      .where(and(eq(bookings.userId, userId), eq(bookings.status, "confirmed")))
      .all()
      .map((row) => row.eventId),
  );
}

export function loadBehaviour(userId: number, historyEnabled: boolean): BehaviourProfile {
  if (!historyEnabled) {
    return { categoryAffinity: {}, tagAffinity: {}, hasSignal: false, strongestCategory: null };
  }
  const rows = db
    .select({
      action: interactions.action,
      createdAt: interactions.createdAt,
      category: events.category,
      eventId: events.id,
    })
    .from(interactions)
    .innerJoin(events, eq(interactions.eventId, events.id))
    .where(eq(interactions.userId, userId))
    .orderBy(desc(interactions.createdAt))
    .limit(400)
    .all();

  if (rows.length === 0) {
    return { categoryAffinity: {}, tagAffinity: {}, hasSignal: false, strongestCategory: null };
  }

  const ids = [...new Set(rows.map((row) => row.eventId))];
  const tagRows = ids.length
    ? db.select().from(eventTags).all().filter((row) => ids.includes(row.eventId))
    : [];
  const tagsByEvent = new Map<number, string[]>();
  for (const row of tagRows) {
    const list = tagsByEvent.get(row.eventId) ?? [];
    list.push(row.tag);
    tagsByEvent.set(row.eventId, list);
  }

  const signals = rows.map((row) => ({
    action: row.action,
    category: row.category as Category,
    tags: tagsByEvent.get(row.eventId) ?? [],
    createdAt: row.createdAt,
  }));

  return buildBehaviourProfile(signals, new Date());
}

function cityAnchor(cityId: number | null, label?: string | null): Anchor | null {
  if (!cityId) return null;
  const city = loadCities().find((entry) => entry.id === cityId);
  if (!city || city.latitude === null || city.longitude === null) return null;
  return { lat: city.latitude, lng: city.longitude, label: label ?? city.name };
}

export function loadViewer(userId: number | null): Viewer {
  if (!userId) {
    return {
      userId: null,
      preferences: null,
      interests: [],
      tagWeights: [],
      savedIds: new Set(),
      bookedEventIds: new Set(),
      behaviour: { categoryAffinity: {}, tagAffinity: {}, hasSignal: false, strongestCategory: null },
      anchor: null,
    };
  }
  const preferences = loadPreferences(userId);
  const anchor =
    preferences.useApproxLocation && preferences.approxLat !== null && preferences.approxLng !== null
      ? { lat: preferences.approxLat, lng: preferences.approxLng, label: "your approximate location" }
      : cityAnchor(preferences.cityId);

  return {
    userId,
    preferences,
    interests: loadInterests(userId),
    tagWeights: loadTagWeights(userId),
    savedIds: loadSavedIds(userId),
    bookedEventIds: loadBookedEventIds(userId),
    behaviour: loadBehaviour(userId, preferences.historyEnabled),
    anchor,
  };
}

export interface AnchorOverride {
  lat?: number | null;
  lng?: number | null;
  cityId?: number | null;
  label?: string | null;
}

/**
 * Explicit query location beats a saved preference, because the person just
 * chose it. A city filter is also a valid anchor for "within N km of <city>".
 */
export function resolveAnchor(viewer: Viewer, override: AnchorOverride = {}): Anchor | null {
  if (override.lat !== undefined && override.lat !== null && override.lng !== undefined && override.lng !== null) {
    return { lat: override.lat, lng: override.lng, label: override.label ?? "the location you chose" };
  }
  if (override.cityId) {
    const anchor = cityAnchor(override.cityId, override.label);
    if (anchor) return anchor;
  }
  return viewer.anchor;
}

export function rankingProfile(
  viewer: Viewer,
  overrides: { anchor?: Anchor | null; budgetMaxPaise?: number | null; schedule?: SchedulePreference } = {},
): RankingProfile {
  return {
    interests: viewer.interests,
    tagWeights: viewer.tagWeights,
    budgetMaxPaise: overrides.budgetMaxPaise ?? viewer.preferences?.budgetMaxPaise ?? null,
    schedule: overrides.schedule ?? viewer.preferences?.schedule ?? "any",
    anchor: overrides.anchor ?? viewer.anchor,
    behaviour: viewer.behaviour,
    personalizationEnabled: viewer.preferences?.personalizationEnabled ?? true,
  };
}

export function isPersonalisationReady(viewer: Viewer): boolean {
  const enabled = viewer.preferences?.personalizationEnabled ?? true;
  return Boolean(enabled && (viewer.interests.length > 0 || viewer.behaviour.hasSignal));
}
