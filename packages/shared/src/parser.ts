import {
  addDays,
  currentWeekend,
  endOfMonth,
  endOfNextMonth,
  formatShortDate,
  mondayOfWeek,
  nextWeekday,
  nextWeekend,
  startOfNextMonth,
  weekdayIndex,
} from "./dates.js";
import { CATEGORIES, type Category, type CityRef, type ParseResult, type ParsedChip, type SearchFilters, type StateRef } from "./types.js";

/**
 * Offline natural-language filter parser. It recognises a deliberately small,
 * documented grammar and returns only the filters it actually found. Anything
 * else is kept as keyword text or surfaced as an ambiguity, never guessed.
 */

const CATEGORY_SYNONYMS: Record<Category, string[]> = {
  Music: ["music", "concert", "concerts", "gig", "gigs", "live music", "band", "bands", "carnatic", "hindustani", "indie"],
  Festival: ["festival", "festivals", "mela", "mela", "utsav", "utsavam", "carnival", "fair", "celebrations"],
  Food: ["food", "eat", "eating", "brunch", "street food", "food festival", "tasting", "cuisine", "culinary"],
  Art: ["art", "arts", "gallery", "exhibition", "exhibitions", "handloom", "crafts", "craft", "painting"],
  Culture: ["culture", "cultural", "heritage", "history", "historic", "walk", "walks", "museum", "temple"],
  Tech: ["tech", "technology", "startup", "startups", "developer", "developers", "ai", "hackathon", "coding"],
  Family: ["family", "families", "kids", "kid", "children", "child", "toddler"],
  Sports: ["sport", "sports", "run", "running", "race", "cycling", "marathon", "match", "football", "cricket"],
  Comedy: ["comedy", "standup", "stand-up", "stand up", "open mic comedy"],
  Literature: ["literature", "book", "books", "poetry", "author", "authors", "lit fest", "writing"],
  Film: ["film", "films", "cinema", "movie", "movies", "screening", "s screenings"],
  Wellness: ["wellness", "yoga", "meditation", "mindfulness", "retreat", "sound bath"],
};

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const STOPWORDS = new Set(
  `events event the a an in for my me show find near nearby this that these those and or to of with on at free weekend evenings evening night nights morning morning afternoon today tomorrow month week next coming all any please want looking something things around me we i you is are be from about under below less than up upto via plus also not no except excluding without avoid within inside km kilometre kilometre kilometres kilometers rupees rs inr price ticket tickets entry fee cost`.split(
    /\s+/,
  ),
);

const NEGATION = /\b(?:not|no|except|excluding|without|avoid|anything but)\b/;

/**
 * Words that the parser turns into structured filters. They are never repeated
 * back as free-text keywords, because a chip and a keyword for the same word
 * would narrow the results twice.
 */
const STRUCTURED_WORDS = new Set(
  `january february march april may june july august september october november december
   jan feb mar apr jun jul aug sep sept oct nov dec
   sunday monday tuesday wednesday thursday friday saturday
   sun mon tue tues wed thu thur thurs fri sat
   today tonight tomorrow weekend weekends week weeks month months year years date dates calendar
   morning mornings evening evenings afternoon afternoons night nights sunrise breakfast work`.split(/\s+/),
);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsWord(haystack: string, needle: string): boolean {
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(needle)}(?:$|[^a-z0-9])`, "i");
  return pattern.test(haystack);
}

function shortMonthIndex(word: string): number {
  const short = word.slice(0, 3).toLowerCase();
  return MONTHS.findIndex((entry) => entry.startsWith(short));
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateForYear(year: number, monthIndexValue: number, day: number): string | null {
  const candidate = new Date(Date.UTC(year, monthIndexValue, day, 12));
  if (candidate.getUTCMonth() !== monthIndexValue) return null;
  return candidate.toISOString().slice(0, 10);
}

function explicitDate(text: string, today: string): { from: string; to: string; label: string } | null {
  const todayYear = Number(today.slice(0, 4));
  let day: number | null = null;
  let month: number | null = null;

  const dayFirst = text.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/,
  );
  const monthFirst = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/,
  );
  const numeric = text.match(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/);

  if (dayFirst) {
    day = Number(dayFirst[1]);
    month = shortMonthIndex(dayFirst[2]!);
  } else if (monthFirst) {
    month = shortMonthIndex(monthFirst[1]!);
    day = Number(monthFirst[2]);
  } else if (numeric) {
    day = Number(numeric[1]);
    month = Number(numeric[2]) - 1;
    const explicitYear = numeric[3] ? Number(numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3]) : null;
    if (day >= 1 && day <= 31 && month >= 0 && month <= 11) {
      const candidate = dateForYear(explicitYear ?? todayYear, month, day);
      if (candidate) {
        const chosen = explicitYear ? candidate : candidate < today ? dateForYear(todayYear + 1, month, day) : candidate;
        if (chosen) return { from: chosen, to: chosen, label: formatShortDate(chosen) };
      }
    }
    return null;
  }

  if (day === null || month === null || Number.isNaN(day)) return null;
  let candidate = dateForYear(todayYear, month, day);
  if (!candidate) return null;
  if (candidate < today) candidate = dateForYear(todayYear + 1, month, day);
  if (!candidate) return null;
  return { from: candidate, to: candidate, label: formatShortDate(candidate) };
}

function monthRange(text: string, today: string): { from: string; to: string; label: string } | null {
  const match = text.match(
    /\b(?:in|during|for)?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/,
  );
  if (!match) return null;
  const short = match[1]!.slice(0, 3).toLowerCase();
  const month = MONTHS.findIndex((entry) => entry.startsWith(short));
  if (month < 0) return null;
  const year = Number(today.slice(0, 4));
  let first = dateForYear(year, month, 1);
  if (!first) return null;
  let last = endOfMonth(first);
  if (last < today) {
    first = dateForYear(year + 1, month, 1);
    if (!first) return null;
    last = endOfMonth(first);
  }
  return { from: first, to: last, label: `${MONTHS[month]!.replace(/^./, (c) => c.toUpperCase())}` };
}

export function parseNaturalLanguage(
  input: string,
  context: { today: string; cities: CityRef[]; states: StateRef[]; knownTags?: string[] },
): ParseResult {
  const today = context.today;
  const raw = input.trim();
  const text = raw
    .toLowerCase()
    .replace(/[₹]/g, " ₹ ")
    .replace(/\s+/g, " ")
    .trim();
  const filters: Partial<SearchFilters> = {};
  const chips: ParsedChip[] = [];
  const ambiguities: string[] = [];
  let consumed = text;

  if (!text) return { filters: {}, chips: [], residualKeywords: [], ambiguities: [], recognized: false };

  // Negation applies to the clause it introduces, not the whole query.
  const negationClauses: string[] = [];
  for (const match of text.matchAll(/\b(?:not|no|except|excluding|without|avoid)\b([a-z\s,]+)/g)) {
    negationClauses.push(match[1] ?? "");
  }
  const negated = negationClauses.join(" ");

  const categories: Category[] = [];
  const excludedCategories: Category[] = [];
  for (const [category, synonyms] of Object.entries(CATEGORY_SYNONYMS) as [Category, string[]][]) {
    for (const synonym of synonyms) {
      if (!containsWord(text, synonym)) continue;
      const inNegated = negated.length > 0 && containsWord(negated, synonym);
      if (inNegated) {
        if (!excludedCategories.includes(category)) {
          excludedCategories.push(category);
          chips.push({ key: `excludeCategory:${category}`, label: `Not ${category}`, kind: "excludeCategory", value: category });
        }
      } else if (!categories.includes(category)) {
        categories.push(category);
        chips.push({ key: `category:${category}`, label: category, kind: "category", value: category });
      }
    }
  }
  if (categories.length) filters.categories = categories;
  if (excludedCategories.length) filters.excludeCategories = excludedCategories;

  // Free and price caps.
  const free = /\bfree\b|\bno entry fee\b|\bzero cost\b|\bwithout paying\b/.test(text);
  if (free) {
    filters.maxPricePaise = 0;
    filters.includeUnknownPrice = false;
    chips.push({ key: "price:free", label: "Free entry", kind: "price", value: 0 });
  }
  if (!free) {
    const priceMatch =
      text.match(/\b(?:under|below|less than|upto|up to|max(?:imum)?|budget(?: of)?)\s*(?:₹|rs\.?|inr)?\s*([\d][\d,]*)\s*(k|thousand)?\b/) ??
      text.match(/\b(?:₹|rs\.?|inr)\s*([\d][\d,]*)\s*(k)?\b/);
    if (priceMatch) {
      let value = Number(priceMatch[1]!.replace(/,/g, ""));
      if (value > 0 && (priceMatch[2] === "k" || priceMatch[2] === "thousand")) value *= 1000;
      if (value >= 0 && value <= 1_000_000) {
        filters.maxPricePaise = Math.round(value * 100);
        chips.push({
          key: "price:max",
          label: `Under ₹${value.toLocaleString("en-IN")}`,
          kind: "price",
          value: filters.maxPricePaise,
        });
      }
    }
    if (/\b(?:cheap|affordable|inexpensive|budget friendly)\b/.test(text)) {
      ambiguities.push("A budget cap needs a number. Add something like “under ₹500”.");
    }
  }

  // Radius and near-me.
  const radiusMatch = text.match(/\b(?:within|under|inside|up to|upto)\s*([\d.]+)\s*(?:km|kms|kilometres?|kilometers?)\b/);
  if (radiusMatch) {
    const radius = Number(radiusMatch[1]);
    if (Number.isFinite(radius) && radius > 0 && radius <= 500) {
      filters.radiusKm = radius;
      chips.push({ key: "radius", label: `Within ${radius} km`, kind: "radius", value: radius });
    }
  }
  const nearMe = /\bnear me\b|\bnearby\b|\bclose by\b|\bwalking distance\b|\bnear\b/.test(text);
  if (nearMe && !radiusMatch) {
    filters.radiusKm = 10;
    chips.push({ key: "nearMe", label: "Near me (10 km)", kind: "nearMe", value: 10 });
    ambiguities.push("Near me uses your chosen location or device position. Set an anchor in the location control.");
  }

  // Dates.
  let dateLabel: string | null = null;
  const setDate = (from: string, to: string, label: string) => {
    filters.dateFrom = from;
    filters.dateTo = to;
    dateLabel = label;
  };
  if (/\btoday\b|\btonight\b/.test(text)) setDate(today, today, "Today");
  else if (/\btomorrow\b/.test(text)) setDate(addDays(today, 1), addDays(today, 1), "Tomorrow");
  else if (/\bday after tomorrow\b/.test(text)) setDate(addDays(today, 2), addDays(today, 2), "Day after tomorrow");
  else if (/\bnext weekend\b/.test(text)) {
    const range = nextWeekend(today);
    setDate(range.from, range.to, "Next weekend");
  } else if (/\b(?:this|coming)\s+weekend\b/.test(text)) {
    const range = currentWeekend(today);
    setDate(range.from, range.to, "This weekend");
  } else if (/\bweekend\b/.test(text)) {
    const range = currentWeekend(today);
    setDate(range.from, range.to, "This weekend");
  } else if (/\bnext week\b/.test(text)) {
    const monday = addDays(mondayOfWeek(today), 7);
    setDate(monday, addDays(monday, 6), "Next week");
  } else if (/\bthis week\b/.test(text)) {
    setDate(today, addDays(mondayOfWeek(today), 6), "This week");
  } else if (/\bnext month\b/.test(text)) {
    setDate(startOfNextMonth(today), endOfNextMonth(today), "Next month");
  } else if (/\bthis month\b/.test(text)) {
    setDate(today, endOfMonth(today), "This month");
  } else {
    const explicit = explicitDate(text, today);
    if (explicit) setDate(explicit.from, explicit.to, explicit.label);
    else {
      const monthOnly = monthRange(text, today);
      if (monthOnly) setDate(monthOnly.from, monthOnly.to, monthOnly.label);
    }
  }
  if (!filters.dateFrom) {
    const nextDay = text.match(/\bnext\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
    const thisDay = text.match(/\b(?:this\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
    if (nextDay) {
      const index = weekdayIndex(nextDay[1]!);
      if (index !== null) {
        const date = addDays(nextWeekday(today, index), 7);
        setDate(date, date, nextDay[1]!.replace(/^./, (c) => c.toUpperCase()));
      }
    } else if (thisDay) {
      const index = weekdayIndex(thisDay[1]!);
      if (index !== null) {
        const date = nextWeekday(today, index);
        setDate(date, date, thisDay[1]!.replace(/^./, (c) => c.toUpperCase()));
      }
    }
  }
  if (dateLabel) chips.push({ key: "date", label: dateLabel, kind: "date", value: filters.dateFrom ?? null });

  // Time of day.
  let timeOfDay: SearchFilters["timeOfDay"] = null;
  if (/\btonight\b|\bthis evening\b|\bevening\b|\bafter work\b/.test(text)) timeOfDay = "evening";
  else if (/\bmorning\b|\bbreakfast\b|\bsunrise\b/.test(text)) timeOfDay = "morning";
  else if (/\bafternoon\b|\bmidday\b/.test(text)) timeOfDay = "afternoon";
  else if (/\bnight\b|\blate night\b/.test(text)) timeOfDay = "night";
  if (timeOfDay) {
    filters.timeOfDay = timeOfDay;
    chips.push({
      key: "time",
      label: timeOfDay.replace(/^./, (c) => c.toUpperCase()),
      kind: "time",
      value: timeOfDay,
    });
  }

  // City, then state.
  const cityCandidates = context.cities
    .flatMap((city) => [city.name, ...city.aliases].map((alias) => ({ city, alias })))
    .filter((entry) => entry.alias.length > 2)
    .sort((a, b) => b.alias.length - a.alias.length);
  let matchedCity: CityRef | null = null;
  for (const entry of cityCandidates) {
    if (containsWord(text, entry.alias.toLowerCase())) {
      matchedCity = entry.city;
      filters.cityId = entry.city.id;
      chips.push({ key: "city", label: entry.city.name, kind: "city", value: entry.city.id });
      consumed = consumed.replace(new RegExp(`\\b${escapeRegExp(entry.alias)}\\b`, "gi"), " ");
      break;
    }
  }
  let matchedState: StateRef | null = null;
  if (!matchedCity) {
    const stateCandidates = context.states
      .flatMap((state) => [state.name, ...state.aliases].map((alias) => ({ state, alias })))
      .filter((entry) => entry.alias.length > 2)
      .sort((a, b) => b.alias.length - a.alias.length);
    for (const entry of stateCandidates) {
      if (containsWord(text, entry.alias.toLowerCase())) {
        matchedState = entry.state;
        filters.stateCode = entry.state.code;
        chips.push({ key: "state", label: entry.state.name, kind: "state", value: entry.state.code });
        consumed = consumed.replace(new RegExp(`\\b${escapeRegExp(entry.alias)}\\b`, "gi"), " ");
        break;
      }
    }
  }

  // Known tags from the local catalogue. A tag that simply repeats the city, a
  // state or a category already turned into a chip is skipped, because it adds
  // no filter.
  const tags: string[] = [];
  const redundantTags = new Set<string>([
    ...(matchedCity ? [matchedCity.name.toLowerCase(), ...matchedCity.aliases.map((alias) => alias.toLowerCase())] : []),
    ...(matchedState ? [matchedState.name.toLowerCase(), ...matchedState.aliases.map((alias) => alias.toLowerCase())] : []),
    ...categories.map((category) => category.toLowerCase()),
  ]);
  for (const tag of context.knownTags ?? []) {
    if (tag.length < 3) continue;
    if (redundantTags.has(tag.toLowerCase())) continue;
    if (free && tag.toLowerCase() === "free") continue;
    if (containsWord(text, tag.toLowerCase())) {
      tags.push(tag);
      chips.push({ key: `tag:${tag}`, label: tag, kind: "tag", value: tag });
      consumed = consumed.replace(new RegExp(`\\b${escapeRegExp(tag)}\\b`, "gi"), " ");
    }
  }
  if (tags.length) filters.tags = tags;

  // Residual keyword text, after removing everything we understood.
  for (const [category, synonyms] of Object.entries(CATEGORY_SYNONYMS) as [Category, string[]][]) {
    for (const synonym of synonyms) {
      if (containsWord(text, synonym)) {
        consumed = consumed.replace(new RegExp(`\\b${escapeRegExp(synonym)}\\b`, "gi"), " ");
      }
    }
    void category;
  }
  const residual = consumed
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length > 2 && !STOPWORDS.has(word) && !STRUCTURED_WORDS.has(word) && !/^\d+$/.test(word));
  const uniqueResidual = [...new Set(residual)];
  const residualKeywords = uniqueResidual.slice(0, 8);
  if (residualKeywords.length) {
    filters.q = residualKeywords.join(" ");
    chips.push({
      key: "keyword",
      label: `Keywords: ${residualKeywords.join(", ")}`,
      kind: "keyword",
      value: filters.q,
    });
  }

  if (/\b(?:this|next)\s+(?:diwali|holi|eid|pongal|onam|navratri|durga puja)\b/.test(text) && !filters.dateFrom) {
    ambiguities.push("That festival name is not a date filter. Search by month or a specific date instead.");
  }
  if (/\bwalking distance\b/.test(text)) {
    ambiguities.push("Walking distance is treated as 10 km straight line, not a walking route.");
  }
  if (NEGATION.test(text) && categories.length === 0 && excludedCategories.length === 0 && !free) {
    ambiguities.push("I could not tell what to exclude. Try “not music” or “no comedy”.");
  }

  return {
    filters,
    chips,
    residualKeywords,
    ambiguities: [...new Set(ambiguities)],
    recognized: Object.keys(filters).length > 0,
  };
}

export function mergeParsedFilters(base: SearchFilters, parsed: Partial<SearchFilters>): SearchFilters {
  const next: SearchFilters = { ...base };
  const assign = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K] | undefined) => {
    if (value !== undefined) next[key] = value;
  };
  assign("q", parsed.q);
  assign("cityId", parsed.cityId);
  assign("stateCode", parsed.stateCode);
  assign("categories", parsed.categories);
  assign("excludeCategories", parsed.excludeCategories);
  assign("tags", parsed.tags);
  assign("maxPricePaise", parsed.maxPricePaise);
  assign("includeUnknownPrice", parsed.includeUnknownPrice);
  assign("radiusKm", parsed.radiusKm);
  assign("dateFrom", parsed.dateFrom);
  assign("dateTo", parsed.dateTo);
  assign("timeOfDay", parsed.timeOfDay);
  assign("eventType", parsed.eventType);
  assign("availableOnly", parsed.availableOnly);
  return next;
}
