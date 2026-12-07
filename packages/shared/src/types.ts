export const CATEGORIES = [
  "Music",
  "Festival",
  "Food",
  "Art",
  "Culture",
  "Tech",
  "Family",
  "Sports",
  "Comedy",
  "Literature",
  "Film",
  "Wellness",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const EVENT_TYPES = ["public_event", "festival_observance"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_STATUSES = ["draft", "published", "cancelled", "archived"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export type TimePrecision = "date" | "datetime";
export type SchedulePreference = "any" | "weekend" | "weekday" | "evening" | "morning";
export type TimeOfDay = "morning" | "afternoon" | "evening" | "night";

export type Theme = "dark" | "light";

export interface CityRef {
  id: number;
  name: string;
  stateCode: string;
  stateName: string;
  latitude: number | null;
  longitude: number | null;
  aliases: string[];
}

export interface StateRef {
  code: string;
  name: string;
  type: "state" | "union_territory";
  aliases: string[];
}

export interface EventTag {
  tag: string;
}

export interface EventSource {
  id: number;
  url: string;
  publisher: string;
  verifiedAt: string;
  supports: string[];
  notes: string | null;
}

export interface EventRecord {
  id: number;
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: Category;
  eventType: EventType;
  venue: string | null;
  cityId: number | null;
  cityName: string | null;
  stateCode: string;
  stateName: string;
  latitude: number | null;
  longitude: number | null;
  startDate: string;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  timePrecision: TimePrecision;
  timezone: "Asia/Kolkata";
  priceMinPaise: number | null;
  priceMaxPaise: number | null;
  currency: "INR";
  officialUrl: string | null;
  image: string | null;
  imageKind: "representative_artwork" | "official" | "none";
  imageCredit: string | null;
  status: EventStatus;
  verifiedAt: string;
  publishedAt: string | null;
  demoBookingEnabled: boolean;
  demoCapacity: number | null;
  demoBooked: number;
  tags: string[];
  sources: EventSource[];
  createdAt: string;
  updatedAt: string;
}

export interface FitComponent {
  key: "interest" | "behaviour" | "distance" | "budget" | "schedule" | "upcoming";
  label: string;
  weight: number;
  available: boolean;
  value: number | null;
  points: number;
  reason: string | null;
}

export interface FitResult {
  mode: "personalised" | "general";
  score: number | null;
  components: FitComponent[];
  reasons: string[];
  distanceKm: number | null;
  distanceLabel: string | null;
}

export interface EventCardData extends EventRecord {
  fit: FitResult | null;
  saved: boolean;
  bookingState: "open" | "full" | "disabled" | "past" | "not_bookable";
}

export interface SearchFilters {
  q: string;
  cityId: number | null;
  stateCode: string | null;
  categories: Category[];
  excludeCategories: Category[];
  tags: string[];
  maxPricePaise: number | null;
  includeUnknownPrice: boolean;
  radiusKm: number | null;
  anchorLat: number | null;
  anchorLng: number | null;
  anchorCityId: number | null;
  dateFrom: string | null;
  dateTo: string | null;
  timeOfDay: TimeOfDay | null;
  eventType: EventType | null;
  availableOnly: boolean;
}

export interface ParsedChip {
  key: string;
  label: string;
  kind:
    | "city"
    | "state"
    | "category"
    | "excludeCategory"
    | "tag"
    | "price"
    | "radius"
    | "date"
    | "time"
    | "nearMe"
    | "keyword";
  value: string | number | null;
}

export interface ParseResult {
  filters: Partial<SearchFilters>;
  chips: ParsedChip[];
  residualKeywords: string[];
  ambiguities: string[];
  recognized: boolean;
}

export interface UserProfile {
  userId: number;
  displayName: string;
  email: string;
  username: string;
  role: "user" | "admin";
  preferences: {
    cityId: number | null;
    stateCode: string | null;
    budgetMaxPaise: number | null;
    radiusKm: number | null;
    schedule: SchedulePreference;
    theme: Theme;
    personalizationEnabled: boolean;
    historyEnabled: boolean;
    useApproxLocation: boolean;
    approxLat: number | null;
    approxLng: number | null;
  };
  interests: { category: Category; weight: number }[];
  tagWeights: { tag: string; weight: number }[];
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface SearchMeta {
  total: number;
  page: number;
  pageSize: number;
  unknownDistanceExcluded: number;
  unknownPriceExcluded: number;
  generalDiscovery: boolean;
  catalogueRefreshedAt: string | null;
}
