import type {
  Category,
  CityRef,
  EventCardData,
  EventRecord,
  FitResult,
  ParsedChip,
  SearchFilters,
  StateRef,
  UserProfile,
} from "@led/shared";

export interface MetaResponse {
  today: string;
  app: {
    name: string;
    shortName: string;
    version: string;
    mode: string;
  };
  categories: Category[];
  categoryCounts: Record<string, number>;
  states: (StateRef & { eventCount: number })[];
  cities: (CityRef & { eventCount: number })[];
  tags: string[];
  catalogue: {
    refreshedAt: string | null;
    version: string | null;
    publicEvents: number;
    observances: number;
    upcoming: number;
    policy: string;
  };
}

export interface MeResponse {
  user: UserProfile | null;
  csrfToken: string;
}

export interface SearchResponse {
  items: EventCardData[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  meta: {
    total: number;
    page: number;
    pageSize: number;
    unknownDistanceExcluded: number;
    unknownPriceExcluded: number;
    unknownTimeExcluded: number;
    generalDiscovery: boolean;
    catalogueRefreshedAt: string | null;
    anchorLabel: string | null;
    radiusKm: number | null;
  };
  query: {
    text: string;
    chips: ParsedChip[];
    ambiguities: string[];
    recognized: boolean;
    filters: SearchFilters;
  };
  facets: {
    categories: { category: Category; count: number }[];
  };
}

export interface Rail {
  key: string;
  title: string;
  subtitle: string;
  items: EventCardData[];
  mode: "personalised" | "general";
}

export interface RecommendationsResponse {
  today: string;
  surface: "home" | "festivals";
  rails: Rail[];
  personalisation: {
    enabled: boolean;
    ready: boolean;
    reason: string;
  };
  catalogue: {
    refreshedAt: string | null;
    upcoming: number;
  };
}

export interface EventResponse {
  today: string;
  event: EventCardData;
  related: EventCardData[];
  booking: {
    state: EventCardData["bookingState"];
    seatsLeft: number | null;
    unitPricePaise: number;
    simulated: boolean;
  };
}

export interface CalendarDay {
  date: string;
  items: EventCardData[];
  publicEvents: number;
  observances: number;
}

export interface CalendarResponse {
  today: string;
  month: string;
  from: string;
  to: string;
  previousMonth: string;
  nextMonth: string;
  days: CalendarDay[];
  totals: {
    events: number;
    publicEvents: number;
    observances: number;
  };
  weekend: { from: string; to: string };
}

export interface SavedResponse {
  items: { savedAt: string; card: EventCardData }[];
  total: number;
  today: string;
}

export interface Booking {
  id: number;
  reference: string;
  eventId: number;
  eventSlug: string;
  category: string;
  image: string | null;
  title: string;
  startDate: string;
  city: string | null;
  venue: string | null;
  quantity: number;
  unitPricePaise: number;
  totalPaise: number;
  status: "confirmed" | "cancelled";
  demo: true;
  createdAt: string;
  cancelledAt: string | null;
  canCancel: boolean;
}

export interface BookingsResponse {
  today: string;
  items: Booking[];
  total: number;
  note: string;
}

export interface BookingResponse {
  booking: Booking;
  idempotent?: boolean;
}

export interface FitSummary {
  fit: FitResult;
}

export interface AdminOverviewResponse {
  today: string;
  counts: {
    users: number;
    admins: number;
    events: number;
    published: number;
    draft: number;
    cancelled: number;
    archived: number;
    upcoming: number;
    saved: number;
    interactions: number;
    sources: number;
    bookings: number;
    confirmedBookings: number;
    seatsReserved: number;
  };
  catalogue: Record<string, string>;
  recentAudit: AdminAuditEntry[];
}

export interface AdminAuditEntry {
  id: number;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
  actor: string | null;
}

export interface AdminEventsResponse {
  today: string;
  total: number;
  items: EventRecord[];
}

export interface AdminSource {
  id: number;
  eventId: number;
  slug: string;
  title: string;
  status: string;
  url: string;
  publisher: string;
  verifiedAt: string;
  supports: string[];
  notes: string | null;
}

export interface AdminSourcesResponse {
  total: number;
  items: AdminSource[];
}

export interface AdminBooking extends Omit<Booking, "canCancel" | "demo" | "image" | "category"> {
  userId: number;
  idempotencyKey: string;
  snapshotTitle: string;
  snapshotStartDate: string;
  snapshotCity: string | null;
  username: string;
  email: string;
  eventSlug: string;
  demo: number;
  cancelledAt: string | null;
}

export interface AdminBookingsResponse {
  total: number;
  items: AdminBooking[];
}

export interface AdminUsersResponse {
  total: number;
  items: {
    id: number;
    email: string;
    username: string;
    displayName: string;
    role: "user" | "admin";
    createdAt: string;
    savedCount: number;
    bookingCount: number;
  }[];
}

export interface AdminAuditResponse {
  items: AdminAuditEntry[];
}

export interface ImportPreviewResponse {
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
  results: {
    index: number;
    ok: boolean;
    slug?: string;
    title?: string;
    duplicate?: boolean;
    errors?: string[];
    warnings?: string[];
  }[];
}

export interface ImportCommitResponse {
  inserted: string[];
  skipped: { index: number; reason: string }[];
  summary: { inserted: number; skipped: number };
}
