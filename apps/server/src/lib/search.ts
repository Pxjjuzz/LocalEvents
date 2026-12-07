import {
  isEventPast,
  rankEvents,
  scoreEvent,
  timeOfDayFor,
  type Category,
  type EventCardData,
  type EventRecord,
  type FitResult,
  type RankingProfile,
  type SearchFilters,
  type TimeOfDay,
} from "@led/shared";
import { haversineKm } from "@led/shared";

export type BookingState = EventCardData["bookingState"];

export function emptyFilters(): SearchFilters {
  return {
    q: "",
    cityId: null,
    stateCode: null,
    categories: [],
    excludeCategories: [],
    tags: [],
    maxPricePaise: null,
    includeUnknownPrice: false,
    radiusKm: null,
    anchorLat: null,
    anchorLng: null,
    anchorCityId: null,
    dateFrom: null,
    dateTo: null,
    timeOfDay: null,
    eventType: null,
    availableOnly: false,
  };
}

export function bookingStateFor(event: EventRecord, today: string): BookingState {
  if (isEventPast(event.startDate, event.endDate, today)) return "past";
  if (!event.demoBookingEnabled) return "not_bookable";
  if (event.demoCapacity !== null && event.demoBooked >= event.demoCapacity) return "full";
  return "open";
}

export function toCard(event: EventRecord, fit: FitResult | null, saved: boolean, today: string): EventCardData {
  return {
    ...event,
    fit,
    saved,
    bookingState: bookingStateFor(event, today),
  };
}

export interface FilterOutcome {
  kept: EventRecord[];
  distanceExcluded: number;
  priceExcluded: number;
  timeExcluded: number;
}

function haystack(event: EventRecord): string {
  return [
    event.title,
    event.summary,
    event.description,
    event.category,
    event.cityName ?? "",
    event.venue ?? "",
    event.stateName,
    ...event.tags,
  ]
    .join(" ")
    .toLowerCase();
}

function overlapsRange(event: EventRecord, dateFrom: string | null, dateTo: string | null): boolean {
  const start = event.startDate;
  const end = event.endDate ?? event.startDate;
  if (dateFrom && end < dateFrom) return false;
  if (dateTo && start > dateTo) return false;
  return true;
}

export function applyFilters(
  events: EventRecord[],
  filters: SearchFilters,
  anchor: { lat: number; lng: number } | null,
  today: string,
): FilterOutcome {
  const keywords = filters.q
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.trim())
    .filter(Boolean);

  let distanceExcluded = 0;
  let priceExcluded = 0;
  let timeExcluded = 0;

  const kept = events.filter((event) => {
    if (keywords.length) {
      const text = haystack(event);
      if (!keywords.every((word) => text.includes(word))) return false;
    }

    if (filters.cityId !== null && event.cityId !== filters.cityId) return false;
    if (filters.stateCode && event.stateCode !== filters.stateCode) return false;
    if (filters.eventType && event.eventType !== filters.eventType) return false;
    if (filters.categories.length && !filters.categories.includes(event.category)) return false;
    if (filters.excludeCategories.length && filters.excludeCategories.includes(event.category)) return false;
    if (filters.tags.length) {
      const lowered = event.tags.map((tag) => tag.toLowerCase());
      if (!filters.tags.some((tag) => lowered.includes(tag.toLowerCase()))) return false;
    }

    if (!overlapsRange(event, filters.dateFrom, filters.dateTo)) return false;

    if (filters.timeOfDay) {
      const eventTime = event.timePrecision === "datetime" ? timeOfDayFor(event.startTime) : null;
      if (eventTime === null) {
        timeExcluded += 1;
        return false;
      }
      if (eventTime !== filters.timeOfDay) return false;
    }

    if (filters.availableOnly) {
      if (bookingStateFor(event, today) !== "open") return false;
    }

    if (filters.maxPricePaise !== null) {
      if (event.priceMinPaise === null) {
        if (!filters.includeUnknownPrice) {
          priceExcluded += 1;
          return false;
        }
      } else if (event.priceMinPaise > filters.maxPricePaise) {
        return false;
      }
    }

    if (filters.radiusKm !== null) {
      if (anchor === null) {
        // No anchor means the radius cannot be applied honestly. The route
        // reports this instead of silently treating everything as nearby.
        return true;
      }
      if (event.latitude === null || event.longitude === null) {
        distanceExcluded += 1;
        return false;
      }
      const distance = haversineKm(anchor, { lat: event.latitude, lng: event.longitude });
      if (distance > filters.radiusKm) return false;
    }

    return true;
  });

  return { kept, distanceExcluded, priceExcluded, timeExcluded };
}

export interface SearchRun {
  items: EventCardData[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  distanceExcluded: number;
  priceExcluded: number;
  timeExcluded: number;
  generalDiscovery: boolean;
}

export interface SearchInput {
  events: EventRecord[];
  filters: SearchFilters;
  profile: RankingProfile;
  anchor: { lat: number; lng: number } | null;
  today: string;
  sort: "relevance" | "date" | "price";
  page: number;
  pageSize: number;
  savedIds: Set<number>;
}

export function runSearch(input: SearchInput): SearchRun {
  const filtered = applyFilters(input.events, input.filters, input.anchor, input.today);

  const ranked = rankEvents(filtered.kept, input.profile, input.today);
  let ordered = ranked;
  if (input.sort === "date") {
    ordered = [...ranked].sort((a, b) => {
      if (a.event.startDate !== b.event.startDate) return a.event.startDate < b.event.startDate ? -1 : 1;
      return a.event.id - b.event.id;
    });
  } else if (input.sort === "price") {
    ordered = [...ranked].sort((a, b) => {
      const aPrice = a.event.priceMinPaise;
      const bPrice = b.event.priceMinPaise;
      if (aPrice === null && bPrice === null) return a.event.startDate.localeCompare(b.event.startDate);
      if (aPrice === null) return 1;
      if (bPrice === null) return -1;
      if (aPrice !== bPrice) return aPrice - bPrice;
      return a.event.startDate.localeCompare(b.event.startDate);
    });
  }

  const total = ordered.length;
  const totalPages = Math.max(1, Math.ceil(total / input.pageSize));
  const page = Math.min(input.page, totalPages);
  const start = (page - 1) * input.pageSize;
  const pageItems = ordered.slice(start, start + input.pageSize);

  return {
    items: pageItems.map((entry) =>
      toCard(entry.event as EventRecord, entry.fit, input.savedIds.has(entry.event.id), input.today),
    ),
    total,
    page,
    pageSize: input.pageSize,
    totalPages,
    distanceExcluded: filtered.distanceExcluded,
    priceExcluded: filtered.priceExcluded,
    timeExcluded: filtered.timeExcluded,
    generalDiscovery: pageItems.every((entry) => entry.fit.mode === "general"),
  };
}

export function fitFor(
  event: EventRecord,
  profile: RankingProfile,
  today: string,
): FitResult {
  return scoreEvent(event, profile, today);
}

export function categoryCounts(events: EventRecord[]): { category: Category; count: number }[] {
  const counts = new Map<Category, number>();
  for (const event of events) {
    counts.set(event.category, (counts.get(event.category) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
}

export function timeOfDayLabel(value: TimeOfDay): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
