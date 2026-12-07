import {
  currentWeekend,
  diversify,
  endOfMonth,
  rankEvents,
  type EventCardData,
  type EventRecord,
  type RankingProfile,
} from "@led/shared";
import { toCard } from "./search.js";

export interface Rail {
  key: string;
  title: string;
  subtitle: string;
  items: EventCardData[];
  mode: "personalised" | "general";
}

interface RailInput {
  events: EventRecord[];
  profile: RankingProfile;
  today: string;
  savedIds: Set<number>;
}

function pick(
  input: RailInput,
  predicate: (event: EventRecord) => boolean,
  limit: number,
  options: { diversify?: boolean; maxPerCategory?: number } = {},
): EventCardData[] {
  const pool = input.events.filter(predicate);
  const ranked = rankEvents(pool, input.profile, input.today);
  const ordered = options.diversify
    ? diversify(
        ranked.map((entry) => ({ ...entry, category: entry.event.category })),
        options.maxPerCategory ?? 2,
      )
    : ranked;
  return ordered
    .slice(0, limit)
    .map((entry) => toCard(entry.event as EventRecord, entry.fit, input.savedIds.has(entry.event.id), input.today));
}

function railMode(items: EventCardData[]): "personalised" | "general" {
  return items.some((item) => item.fit?.mode === "personalised") ? "personalised" : "general";
}

function makeRail(key: string, title: string, subtitle: string, items: EventCardData[]): Rail {
  return { key, title, subtitle, items, mode: railMode(items) };
}

function inRange(event: EventRecord, from: string, to: string): boolean {
  const start = event.startDate;
  const end = event.endDate ?? event.startDate;
  return start <= to && end >= from;
}

export function buildRails(
  input: RailInput,
  surface: "home" | "festivals",
): Rail[] {
  const { events, today } = input;
  const weekend = currentWeekend(today);
  const monthFrom = `${today.slice(0, 7)}-01`;
  const monthTo = endOfMonth(today);
  const rails: Rail[] = [];

  if (surface === "home") {
    const personalised = input.profile.interests.length > 0 || input.profile.behaviour.hasSignal;
    const head = pick(input, () => true, 6, { diversify: true });
    rails.push(
      personalised
        ? makeRail("for-you", "For you", "Ranked on the interests you chose and what you have opened.", head)
        : makeRail("happening-soon", "Happening soon", "The next things on the calendar, whatever your taste.", head),
    );

    rails.push(
      makeRail(
        "this-weekend",
        "This weekend",
        "Saturday and Sunday around the country.",
        pick(input, (event) => inRange(event, weekend.from, weekend.to), 6),
      ),
    );

    rails.push(
      makeRail(
        "festivals",
        "Festivals and melas",
        "Craft fairs, harvest weeks and street festivals.",
        pick(
          input,
          (event) =>
            event.category === "Festival" ||
            event.tags.some((tag) => /mela|craft|fair|festival/i.test(tag)),
          6,
          { diversify: true, maxPerCategory: 3 },
        ),
      ),
    );

    rails.push(
      makeRail(
        "free",
        "Free entry",
        "Events whose source states there is no charge.",
        pick(input, (event) => event.priceMinPaise === 0, 6),
      ),
    );

    rails.push(
      makeRail(
        "across-india",
        "Across India",
        "One good reason to leave your own state.",
        pick(input, (event) => event.eventType === "public_event", 8, {
          diversify: true,
          maxPerCategory: 4,
        }),
      ),
    );
    return rails;
  }

  rails.push(
    makeRail(
      "festivals-now",
      "Festivals and melas",
      "Announced public festivals with a place and a date.",
      pick(
        input,
        (event) => event.eventType === "public_event",
        8,
        { diversify: true, maxPerCategory: 4 },
      ),
    ),
  );

  rails.push(
    makeRail(
      "observances",
      "Observances ahead",
      "Date-only religious and national observances. No venue or ticket is implied.",
      pick(input, (event) => event.eventType === "festival_observance", 8, {
        diversify: true,
        maxPerCategory: 4,
      }),
    ),
  );

  rails.push(
    makeRail(
      "this-month",
      "Still this month",
      "Everything between today and the end of the month.",
      pick(input, (event) => inRange(event, today, monthTo), 8, { diversify: true }),
    ),
  );

  rails.push(
    makeRail(
      "plan-ahead",
      "Plan ahead",
      "Announced dates far enough out to book travel.",
      pick(input, (event) => inRange(event, monthFrom, monthTo) === false, 8, {
        diversify: true,
        maxPerCategory: 4,
      }),
    ),
  );

  return rails;
}
