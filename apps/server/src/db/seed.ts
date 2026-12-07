import crypto from "node:crypto";
import type { Category } from "@led/shared";
import type { AppSqlite } from "./client.js";
import { CITIES } from "../data/cities.js";
import { STATES } from "../data/states.js";
import { CATALOGUE } from "../data/catalogue.js";

const CATEGORY_IMAGE: Record<Category, string> = {
  Music: "/images/categories/music.svg",
  Festival: "/images/categories/festival.svg",
  Food: "/images/categories/food.svg",
  Art: "/images/categories/art.svg",
  Culture: "/images/categories/culture.svg",
  Tech: "/images/categories/tech.svg",
  Family: "/images/categories/family.svg",
  Sports: "/images/categories/sports.svg",
  Comedy: "/images/categories/comedy.svg",
  Literature: "/images/categories/literature.svg",
  Film: "/images/categories/film.svg",
  Wellness: "/images/categories/wellness.svg",
};

const IMAGE_CREDIT = "Representative category artwork drawn for this project.";

export interface SeedResult {
  states: number;
  cities: number;
  events: number;
  created: number;
  updated: number;
}

export function seedDatabase(sqlite: AppSqlite, now = new Date()): SeedResult {
  const iso = now.toISOString();

  // Re-seeding is a no-op when the compiled catalogue and the database agree.
  // Without this guard, repeated INSERT ... ON CONFLICT DO UPDATE statements
  // would keep consuming AUTOINCREMENT rowids on every server start.
  const signature = crypto
    .createHash("sha256")
    .update(
      JSON.stringify(
        CATALOGUE.map((entry) => [entry.slug, entry.title, entry.startDate, entry.endDate, entry.sources.length]),
      ),
    )
    .digest("hex")
    .slice(0, 20);
  const storedSignature = (
    sqlite.prepare("SELECT value FROM catalogue_meta WHERE key = 'catalogue_signature'").get() as
      | { value: string }
      | undefined
  )?.value;
  if (storedSignature === signature) {
    const stateCount = (sqlite.prepare("SELECT COUNT(*) AS c FROM states").get() as { c: number }).c;
    const cityCount = (sqlite.prepare("SELECT COUNT(*) AS c FROM cities").get() as { c: number }).c;
    const eventCount = (sqlite.prepare("SELECT COUNT(*) AS c FROM events").get() as { c: number }).c;
    return { states: stateCount, cities: cityCount, events: eventCount, created: 0, updated: 0 };
  }

  const insertState = sqlite.prepare(`
    INSERT INTO states (code, name, type, aliases)
    VALUES (@code, @name, @type, @aliases)
    ON CONFLICT(code) DO UPDATE SET name = excluded.name, type = excluded.type, aliases = excluded.aliases
  `);
  const insertCity = sqlite.prepare(`
    INSERT INTO cities (name, state_code, latitude, longitude, aliases, provenance)
    VALUES (@name, @stateCode, @latitude, @longitude, @aliases, @provenance)
    ON CONFLICT(name, state_code) DO UPDATE SET
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      aliases = excluded.aliases,
      provenance = excluded.provenance
  `);

  const selectCityId = sqlite.prepare("SELECT id FROM cities WHERE name = ? AND state_code = ?");
  const selectEventId = sqlite.prepare("SELECT id FROM events WHERE slug = ?");
  const insertEvent = sqlite.prepare(`
    INSERT INTO events (
      slug, title, summary, description, category, event_type, venue, city_id, state_code,
      latitude, longitude, start_date, end_date, start_time, end_time, time_precision, timezone,
      price_min_paise, price_max_paise, currency, official_url, image, image_kind, image_credit,
      status, verified_at, published_at, demo_booking_enabled, demo_capacity, demo_booked,
      created_at, updated_at
    ) VALUES (
      @slug, @title, @summary, @description, @category, @eventType, @venue, @cityId, @stateCode,
      @latitude, @longitude, @startDate, @endDate, @startTime, @endTime, @timePrecision, 'Asia/Kolkata',
      @priceMinPaise, @priceMaxPaise, 'INR', @officialUrl, @image, 'representative_artwork', @imageCredit,
      'published', @verifiedAt, @publishedAt, @demoBookingEnabled, @demoCapacity, 0,
      @createdAt, @updatedAt
    )
    ON CONFLICT(slug) DO UPDATE SET
      title = excluded.title,
      summary = excluded.summary,
      description = excluded.description,
      category = excluded.category,
      event_type = excluded.event_type,
      venue = excluded.venue,
      city_id = excluded.city_id,
      state_code = excluded.state_code,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      start_date = excluded.start_date,
      end_date = excluded.end_date,
      start_time = excluded.start_time,
      end_time = excluded.end_time,
      time_precision = excluded.time_precision,
      price_min_paise = excluded.price_min_paise,
      price_max_paise = excluded.price_max_paise,
      official_url = excluded.official_url,
      image = excluded.image,
      image_kind = excluded.image_kind,
      image_credit = excluded.image_credit,
      verified_at = excluded.verified_at,
      demo_booking_enabled = excluded.demo_booking_enabled,
      demo_capacity = excluded.demo_capacity,
      updated_at = excluded.updated_at
  `);

  const deleteTags = sqlite.prepare("DELETE FROM event_tags WHERE event_id = ?");
  const insertTag = sqlite.prepare("INSERT INTO event_tags (event_id, tag) VALUES (?, ?)");
  const deleteSources = sqlite.prepare("DELETE FROM event_sources WHERE event_id = ?");
  const insertSource = sqlite.prepare(`
    INSERT INTO event_sources (event_id, url, publisher, verified_at, supports, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertMeta = sqlite.prepare(`
    INSERT INTO catalogue_meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);

  const seedTx = sqlite.transaction(() => {
    for (const state of STATES) {
      insertState.run({
        code: state.code,
        name: state.name,
        type: state.type,
        aliases: JSON.stringify(state.aliases),
      });
    }

    for (const city of CITIES) {
      insertCity.run({
        name: city.name,
        stateCode: city.stateCode,
        latitude: city.latitude,
        longitude: city.longitude,
        aliases: JSON.stringify(city.aliases),
        provenance: "Rounded public city-centre coordinates for distance estimation.",
      });
    }

    let created = 0;
    let updated = 0;
    for (const entry of CATALOGUE) {
      const cityRow = entry.city ? (selectCityId.get(entry.city, entry.stateCode) as { id: number } | undefined) : undefined;
      const cityId = cityRow?.id ?? null;
      const existing = selectEventId.get(entry.slug) as { id: number } | undefined;
      if (existing) updated += 1;
      else created += 1;

      insertEvent.run({
        slug: entry.slug,
        title: entry.title,
        summary: entry.summary,
        description: entry.description,
        category: entry.category,
        eventType: entry.eventType,
        venue: entry.venue,
        cityId,
        stateCode: entry.stateCode,
        latitude: entry.latitude,
        longitude: entry.longitude,
        startDate: entry.startDate,
        endDate: entry.endDate,
        startTime: entry.startTime,
        endTime: entry.endTime,
        timePrecision: entry.timePrecision,
        priceMinPaise: entry.priceMinPaise,
        priceMaxPaise: entry.priceMaxPaise,
        officialUrl: entry.officialUrl,
        image: CATEGORY_IMAGE[entry.category],
        imageCredit: IMAGE_CREDIT,
        verifiedAt: entry.sources[0]?.verifiedAt ?? iso,
        publishedAt: entry.sources[0]?.verifiedAt ?? iso,
        demoBookingEnabled: entry.demoBookingEnabled ? 1 : 0,
        demoCapacity: entry.demoCapacity,
        createdAt: iso,
        updatedAt: iso,
      });

      const id = (selectEventId.get(entry.slug) as { id: number } | undefined)?.id;
      if (!id) throw new Error(`Seed could not read back event ${entry.slug}`);

      deleteTags.run(id);
      for (const tag of [...new Set(entry.tags)]) {
        insertTag.run(id, tag);
      }

      deleteSources.run(id);
      for (const source of entry.sources) {
        insertSource.run(
          id,
          source.url,
          source.publisher,
          source.verifiedAt,
          JSON.stringify(source.supports),
          source.notes ?? null,
        );
      }
    }

    const refreshedAt = CATALOGUE.flatMap((entry) => entry.sources.map((source) => source.verifiedAt)).sort().at(-1) ?? iso;
    insertMeta.run("catalogue_version", "2026.12.1");
    insertMeta.run("catalogue_refreshed_at", refreshedAt);
    insertMeta.run("catalogue_source", "Curated register of official government and organiser pages");
    insertMeta.run("catalogue_signature", signature);
    insertMeta.run("catalogue_public_events", String(CATALOGUE.filter((entry) => entry.eventType === "public_event").length));
    insertMeta.run("catalogue_observances", String(CATALOGUE.filter((entry) => entry.eventType === "festival_observance").length));
    insertMeta.run("seeded_at", iso);

    return { created, updated };
  });

  const counts = seedTx();

  const stateCount = (sqlite.prepare("SELECT COUNT(*) AS c FROM states").get() as { c: number }).c;
  const cityCount = (sqlite.prepare("SELECT COUNT(*) AS c FROM cities").get() as { c: number }).c;
  const eventCount = (sqlite.prepare("SELECT COUNT(*) AS c FROM events").get() as { c: number }).c;

  return {
    states: stateCount,
    cities: cityCount,
    events: eventCount,
    created: counts.created,
    updated: counts.updated,
  };
}
