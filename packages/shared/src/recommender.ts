import { formatPrice, daysUntil, isEventPast } from "./dates.js";
import type {
  Category,
  FitComponent,
  FitResult,
  SchedulePreference,
} from "./types.js";

/**
 * Deterministic content-based recommender.
 *
 * Final weights (sum 1.00):
 *   explicit interest 0.40, learned behaviour 0.20, distance 0.15,
 *   budget fit 0.10, schedule fit 0.10, upcoming relevance 0.05.
 *
 * A component that cannot be computed honestly (no anchor, unknown price,
 * no schedule preference, no behaviour history) is marked unavailable and the
 * remaining weights are renormalised. Components are always reported, so the
 * UI can show what was and was not used.
 */

export const WEIGHTS = {
  interest: 0.4,
  behaviour: 0.2,
  distance: 0.15,
  budget: 0.1,
  schedule: 0.1,
  upcoming: 0.05,
} as const;

export const DISTANCE_DECAY_KM = 50;

export interface RankableEvent {
  id: number;
  slug: string;
  title: string;
  category: Category;
  tags: string[];
  cityId: number | null;
  cityName: string | null;
  latitude: number | null;
  longitude: number | null;
  startDate: string;
  endDate: string | null;
  startTime: string | null;
  timePrecision: "date" | "datetime";
  priceMinPaise: number | null;
  priceMaxPaise: number | null;
  eventType: "public_event" | "festival_observance";
}

export interface Anchor {
  lat: number;
  lng: number;
  label: string;
}

export interface BehaviourProfile {
  categoryAffinity: Partial<Record<Category, number>>;
  tagAffinity: Record<string, number>;
  hasSignal: boolean;
  strongestCategory: Category | null;
}

export interface RankingProfile {
  interests: { category: Category; weight: number }[];
  tagWeights: { tag: string; weight: number }[];
  budgetMaxPaise: number | null;
  schedule: SchedulePreference;
  anchor: Anchor | null;
  behaviour: BehaviourProfile;
  personalizationEnabled: boolean;
}

export interface RankedEvent {
  event: RankableEvent;
  fit: FitResult;
}

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const radius = 6371;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function component(
  key: FitComponent["key"],
  label: string,
  weight: number,
  available: boolean,
  value: number | null,
  reason: string | null,
): FitComponent {
  return {
    key,
    label,
    weight,
    available: available && value !== null,
    value: available && value !== null ? clamp01(value) : null,
    points: 0,
    reason: available ? reason : null,
  };
}

function eventStartInstant(event: RankableEvent, today: string): number {
  const start = daysUntil(today, event.startDate);
  return start;
}

export function scoreEvent(
  event: RankableEvent,
  profile: RankingProfile,
  today: string,
): FitResult {
  const personalizationOn = profile.personalizationEnabled;
  const interestWeights = new Map(profile.interests.map((entry) => [entry.category, entry.weight]));
  const tagWeights = new Map(profile.tagWeights.map((entry) => [entry.tag.toLowerCase(), entry.weight]));

  // 1. Explicit interest and tag affinity.
  let interestValue: number | null = null;
  let interestReason: string | null = null;
  if (personalizationOn && (interestWeights.size > 0 || tagWeights.size > 0)) {
    const categoryWeight = clamp01(interestWeights.get(event.category) ?? 0);
    let bestTag = 0;
    let bestTagName: string | null = null;
    for (const tag of event.tags) {
      const weight = clamp01(tagWeights.get(tag.toLowerCase()) ?? 0);
      if (weight > bestTag) {
        bestTag = weight;
        bestTagName = tag;
      }
    }
    interestValue = Math.max(categoryWeight, bestTag);
    if (bestTagName && bestTag >= categoryWeight && bestTag > 0) {
      interestReason = `You follow the ${bestTagName} tag`;
    } else if (categoryWeight > 0) {
      interestReason = `Matches your interest in ${event.category}`;
    } else {
      interestReason = `You have not shown interest in ${event.category} yet`;
    }
  }

  // 2. Learned behaviour (decayed, clamped server-side).
  let behaviourValue: number | null = null;
  let behaviourReason: string | null = null;
  if (personalizationOn && profile.behaviour.hasSignal) {
    const categoryAffinity = clamp01(profile.behaviour.categoryAffinity[event.category] ?? 0);
    let bestTag = 0;
    let bestTagName: string | null = null;
    for (const tag of event.tags) {
      const affinity = clamp01(profile.behaviour.tagAffinity[tag.toLowerCase()] ?? 0);
      if (affinity > bestTag) {
        bestTag = affinity;
        bestTagName = tag;
      }
    }
    behaviourValue = Math.max(categoryAffinity, bestTag);
    if (behaviourValue > 0.05) {
      behaviourReason = bestTagName
        ? `Your recent activity leans toward ${bestTagName}`
        : `Your recent activity leans toward ${event.category}`;
    } else {
      behaviourReason = "No activity signal for this category yet";
    }
  }

  // 3. Distance from the user's chosen anchor, straight line only.
  let distanceValue: number | null = null;
  let distanceReason: string | null = null;
  let distanceKm: number | null = null;
  if (
    profile.anchor &&
    event.latitude !== null &&
    event.longitude !== null
  ) {
    distanceKm = haversineKm(profile.anchor, { lat: event.latitude, lng: event.longitude });
    distanceValue = clamp01(1 - distanceKm / DISTANCE_DECAY_KM);
    distanceReason = `${distanceKm.toFixed(1)} km straight line from ${profile.anchor.label}`;
  }

  // 4. Budget. Unknown price is unknown, never "free".
  let budgetValue: number | null = null;
  let budgetReason: string | null = null;
  if (event.priceMinPaise !== null && profile.budgetMaxPaise !== null) {
    if (event.priceMinPaise === 0 && (event.priceMaxPaise === null || event.priceMaxPaise === 0)) {
      budgetValue = 1;
      budgetReason = "Free entry";
    } else if (event.priceMinPaise <= profile.budgetMaxPaise * 0.5) {
      budgetValue = 1;
      budgetReason = `Well inside your ${formatPrice(profile.budgetMaxPaise, null)} budget`;
    } else if (event.priceMinPaise <= profile.budgetMaxPaise) {
      budgetValue = 0.75;
      budgetReason = `Inside your ${formatPrice(profile.budgetMaxPaise, null)} budget`;
    } else {
      budgetValue = 0;
      budgetReason = `Above your ${formatPrice(profile.budgetMaxPaise, null)} budget`;
    }
  }

  // 5. Schedule preference. Date-only observances cannot prove a start time.
  let scheduleValue: number | null = null;
  let scheduleReason: string | null = null;
  const schedule = profile.schedule;
  if (schedule !== "any") {
    const dow = new Date(`${event.startDate}T12:00:00Z`).getUTCDay();
    const isWeekend = dow === 0 || dow === 6;
    if (schedule === "weekend" || schedule === "weekday") {
      const matches = schedule === "weekend" ? isWeekend : !isWeekend;
      scheduleValue = matches ? 1 : 0;
      scheduleReason = matches
        ? schedule === "weekend"
          ? "Happens on a weekend"
          : "Happens on a weekday"
        : schedule === "weekend"
          ? "Not on a weekend"
          : "Falls on a weekend";
    } else if (event.timePrecision === "datetime" && event.startTime) {
      const [hour] = event.startTime.split(":").map(Number) as [number];
      const matches =
        schedule === "evening" ? hour >= 17 : schedule === "morning" ? hour < 12 : true;
      scheduleValue = matches ? 1 : 0;
      scheduleReason = matches
        ? schedule === "evening"
          ? "Starts in the evening"
          : "Starts in the morning"
        : schedule === "evening"
          ? "Starts before 5 pm"
          : "Starts after noon";
    }
  }

  // 6. Upcoming relevance: sooner is better, capped at a 60 day horizon.
  const startDelta = eventStartInstant(event, today);
  const upcomingValue = clamp01(1 - Math.max(0, startDelta) / 60);
  const upcomingReason =
    startDelta <= 0
      ? "Happening now"
      : startDelta === 1
        ? "Starts tomorrow"
        : startDelta <= 14
          ? `Starts in ${startDelta} days`
          : `Starts on ${event.startDate}`;

  const components: FitComponent[] = [
    component("interest", "Your interests", WEIGHTS.interest, interestValue !== null, interestValue, interestReason),
    component("behaviour", "Your activity", WEIGHTS.behaviour, behaviourValue !== null, behaviourValue, behaviourReason),
    component("distance", "Distance", WEIGHTS.distance, distanceValue !== null, distanceValue, distanceReason),
    component("budget", "Budget", WEIGHTS.budget, budgetValue !== null, budgetValue, budgetReason),
    component("schedule", "Schedule", WEIGHTS.schedule, scheduleValue !== null, scheduleValue, scheduleReason),
    component("upcoming", "Coming up", WEIGHTS.upcoming, true, upcomingValue, upcomingReason),
  ];

  const available = components.filter((entry) => entry.available && entry.value !== null);
  const totalWeight = available.reduce((sum, entry) => sum + entry.weight, 0);
  const personalEvidence =
    personalizationOn && ((interestValue !== null && interestValue > 0) || (behaviourValue !== null && behaviourValue > 0.05));

  if (!personalEvidence) {
    // General discovery never claims a personal match. It keeps only factual
    // reasons and leaves the numeric score empty.
    const facts: string[] = [];
    if (event.priceMinPaise === 0) facts.push("Free entry");
    if (event.cityName) facts.push(`In ${event.cityName}`);
    if (startDelta <= 0) facts.push("Happening now");
    else if (startDelta <= 14) facts.push(`Starts in ${startDelta} days`);
    return {
      mode: "general",
      score: null,
      components: components.map((entry) => ({ ...entry, points: 0 })),
      reasons: facts.slice(0, 2),
      distanceKm,
      distanceLabel: distanceKm !== null ? `${distanceKm.toFixed(1)} km away` : null,
    };
  }

  for (const entry of components) {
    entry.points =
      entry.available && entry.value !== null && totalWeight > 0
        ? Math.round(((entry.weight / totalWeight) * entry.value * 100 + Number.EPSILON) * 10) / 10
        : 0;
  }
  const score = Math.min(
    100,
    Math.max(0, Math.round(components.reduce((sum, entry) => sum + entry.points, 0))),
  );

  const reasons = components
    .filter((entry) => entry.available && entry.value !== null && entry.value >= 0.35 && entry.reason)
    .sort((a, b) => b.points - a.points)
    .map((entry) => entry.reason as string)
    .slice(0, 2);

  return {
    mode: "personalised",
    score,
    components,
    reasons: reasons.length ? reasons : ["Matches the filters you chose"],
    distanceKm,
    distanceLabel: distanceKm !== null ? `${distanceKm.toFixed(1)} km away` : null,
  };
}

export function rankEvents(
  events: RankableEvent[],
  profile: RankingProfile,
  today: string,
): RankedEvent[] {
  return events
    .map((event) => ({ event, fit: scoreEvent(event, profile, today) }))
    .sort((a, b) => {
      const aScore = a.fit.score ?? -1;
      const bScore = b.fit.score ?? -1;
      if (bScore !== aScore) return bScore - aScore;
      if (a.event.startDate !== b.event.startDate) {
        return a.event.startDate < b.event.startDate ? -1 : 1;
      }
      return a.event.id - b.event.id;
    });
}

/**
 * Rails only: keep a small spread of categories so one category cannot fill
 * the whole row. It never removes an event that passed the user's filters;
 * overflow is appended after the diversified head.
 */
export function diversify<T extends { category: Category }>(items: T[], maxPerCategory = 2): T[] {
  const counts = new Map<Category, number>();
  const head: T[] = [];
  const tail: T[] = [];
  for (const item of items) {
    const count = counts.get(item.category) ?? 0;
    if (count < maxPerCategory) {
      head.push(item);
      counts.set(item.category, count + 1);
    } else {
      tail.push(item);
    }
  }
  return [...head, ...tail];
}

const INTERACTION_WEIGHTS = {
  view: 1,
  save: 3,
  booking: 5,
  dismiss: -3,
  unsave: -3,
  cancel_booking: -5,
} as const;

export type InteractionAction = keyof typeof INTERACTION_WEIGHTS;

export interface InteractionSignal {
  action: InteractionAction;
  category: Category;
  tags: string[];
  createdAt: string;
}

/**
 * Converts deduplicated local interactions into a clamped 0..1 affinity.
 * 45 day half-life; repeated views are deduplicated by the server before this.
 */
export function buildBehaviourProfile(
  signals: InteractionSignal[],
  now: Date,
  halfLifeDays = 45,
): BehaviourProfile {
  const categoryTotals: Partial<Record<Category, number>> = {};
  const tagTotals: Record<string, number> = {};
  let hasSignal = false;
  for (const signal of signals) {
    const weight = INTERACTION_WEIGHTS[signal.action];
    const ageDays = Math.max(0, (now.getTime() - Date.parse(signal.createdAt)) / 86_400_000);
    const decay = Math.pow(0.5, ageDays / halfLifeDays);
    const value = weight * decay;
    hasSignal = true;
    categoryTotals[signal.category] = (categoryTotals[signal.category] ?? 0) + value;
    for (const tag of signal.tags) {
      const key = tag.toLowerCase();
      tagTotals[key] = (tagTotals[key] ?? 0) + value;
    }
  }
  const categoryAffinity: Partial<Record<Category, number>> = {};
  let strongest: Category | null = null;
  let strongestValue = 0;
  for (const [category, total] of Object.entries(categoryTotals) as [Category, number][]) {
    const affinity = total <= 0 ? 0 : clamp01(1 - Math.exp(-total / 5));
    categoryAffinity[category] = Number(affinity.toFixed(4));
    if (affinity > strongestValue) {
      strongestValue = affinity;
      strongest = category;
    }
  }
  const tagAffinity: Record<string, number> = {};
  for (const [tag, total] of Object.entries(tagTotals)) {
    tagAffinity[tag] = Number((total <= 0 ? 0 : clamp01(1 - Math.exp(-total / 5))).toFixed(4));
  }
  return {
    categoryAffinity,
    tagAffinity,
    hasSignal,
    strongestCategory: strongest,
  };
}

export function isEligibleForDiscovery(
  event: RankableEvent & { status: string },
  today: string,
): boolean {
  return event.status === "published" && !isEventPast(event.startDate, event.endDate, today);
}
