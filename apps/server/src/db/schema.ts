import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const states = sqliteTable("states", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  type: text("type", { enum: ["state", "union_territory"] }).notNull(),
  aliases: text("aliases", { mode: "json" }).$type<string[]>().notNull().default([]),
});

export const cities = sqliteTable(
  "cities",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    stateCode: text("state_code")
      .notNull()
      .references(() => states.code),
    latitude: real("latitude"),
    longitude: real("longitude"),
    aliases: text("aliases", { mode: "json" }).$type<string[]>().notNull().default([]),
    provenance: text("provenance"),
  },
  (table) => [
    uniqueIndex("cities_name_state_unique").on(table.name, table.stateCode),
    index("cities_state_idx").on(table.stateCode),
  ],
);

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    email: text("email").notNull(),
    emailNormalized: text("email_normalized").notNull().unique(),
    username: text("username").notNull(),
    usernameNormalized: text("username_normalized").notNull().unique(),
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["user", "admin"] }).notNull().default("user"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    tokenHash: text("token_hash").notNull().unique(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at").notNull(),
    createdAt: integer("created_at").notNull(),
    revokedAt: integer("revoked_at"),
    lastSeenAt: integer("last_seen_at"),
  },
  (table) => [index("sessions_user_idx").on(table.userId)],
);

export const userPreferences = sqliteTable("user_preferences", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  cityId: integer("city_id").references(() => cities.id, { onDelete: "set null" }),
  stateCode: text("state_code").references(() => states.code),
  budgetMaxPaise: integer("budget_max_paise"),
  radiusKm: integer("radius_km"),
  schedule: text("schedule", { enum: ["any", "weekend", "weekday", "evening", "morning"] })
    .notNull()
    .default("any"),
  theme: text("theme", { enum: ["dark", "light"] }).notNull().default("dark"),
  personalizationEnabled: integer("personalization_enabled", { mode: "boolean" }).notNull().default(true),
  historyEnabled: integer("history_enabled", { mode: "boolean" }).notNull().default(true),
  useApproxLocation: integer("use_approx_location", { mode: "boolean" }).notNull().default(false),
  approxLat: real("approx_lat"),
  approxLng: real("approx_lng"),
  updatedAt: text("updated_at").notNull(),
});

export const userInterests = sqliteTable(
  "user_interests",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    weight: real("weight").notNull(),
  },
  (table) => [uniqueIndex("user_interests_unique").on(table.userId, table.category)],
);

export const userTagWeights = sqliteTable(
  "user_tag_weights",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tagNormalized: text("tag_normalized").notNull(),
    tagLabel: text("tag_label").notNull(),
    weight: real("weight").notNull(),
  },
  (table) => [uniqueIndex("user_tag_weights_unique").on(table.userId, table.tagNormalized)],
);

export const events = sqliteTable(
  "events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    eventType: text("event_type", { enum: ["public_event", "festival_observance"] }).notNull(),
    venue: text("venue"),
    cityId: integer("city_id").references(() => cities.id, { onDelete: "set null" }),
    stateCode: text("state_code")
      .notNull()
      .references(() => states.code),
    latitude: real("latitude"),
    longitude: real("longitude"),
    startDate: text("start_date").notNull(),
    endDate: text("end_date"),
    startTime: text("start_time"),
    endTime: text("end_time"),
    timePrecision: text("time_precision", { enum: ["date", "datetime"] }).notNull().default("date"),
    timezone: text("timezone").notNull().default("Asia/Kolkata"),
    priceMinPaise: integer("price_min_paise"),
    priceMaxPaise: integer("price_max_paise"),
    currency: text("currency").notNull().default("INR"),
    officialUrl: text("official_url"),
    image: text("image"),
    imageKind: text("image_kind", { enum: ["representative_artwork", "official", "none"] })
      .notNull()
      .default("none"),
    imageCredit: text("image_credit"),
    status: text("status", { enum: ["draft", "published", "cancelled", "archived"] })
      .notNull()
      .default("draft"),
    verifiedAt: text("verified_at").notNull(),
    publishedAt: text("published_at"),
    demoBookingEnabled: integer("demo_booking_enabled", { mode: "boolean" }).notNull().default(false),
    demoCapacity: integer("demo_capacity"),
    demoBooked: integer("demo_booked").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("events_discovery_idx").on(table.status, table.startDate),
    index("events_city_idx").on(table.cityId, table.startDate),
    index("events_state_idx").on(table.stateCode, table.startDate),
  ],
);

export const eventTags = sqliteTable(
  "event_tags",
  {
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    tag: text("tag").notNull(),
  },
  (table) => [uniqueIndex("event_tags_unique").on(table.eventId, table.tag)],
);

export const eventSources = sqliteTable(
  "event_sources",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    publisher: text("publisher").notNull(),
    verifiedAt: text("verified_at").notNull(),
    supports: text("supports", { mode: "json" }).$type<string[]>().notNull().default([]),
    notes: text("notes"),
  },
  (table) => [index("event_sources_event_idx").on(table.eventId)],
);

export const savedEvents = sqliteTable(
  "saved_events",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull(),
  },
  (table) => [uniqueIndex("saved_events_unique").on(table.userId, table.eventId)],
);

export const interactions = sqliteTable(
  "interactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    action: text("action", {
      enum: ["view", "save", "unsave", "booking", "cancel_booking", "dismiss"],
    }).notNull(),
    createdAt: text("created_at").notNull(),
    dedupeKey: text("dedupe_key").unique(),
  },
  (table) => [index("interactions_user_idx").on(table.userId, table.createdAt)],
);

export const bookings = sqliteTable(
  "bookings",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    reference: text("reference").notNull().unique(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    eventId: integer("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    quantity: integer("quantity").notNull(),
    unitPricePaise: integer("unit_price_paise").notNull(),
    totalPaise: integer("total_paise").notNull(),
    status: text("status", { enum: ["confirmed", "cancelled"] }).notNull().default("confirmed"),
    idempotencyKey: text("idempotency_key").notNull(),
    snapshotTitle: text("snapshot_title").notNull(),
    snapshotStartDate: text("snapshot_start_date").notNull(),
    snapshotCity: text("snapshot_city"),
    snapshotVenue: text("snapshot_venue"),
    demo: integer("demo").notNull().default(1),
    createdAt: text("created_at").notNull(),
    cancelledAt: text("cancelled_at"),
  },
  (table) => [uniqueIndex("bookings_idempotency_unique").on(table.userId, table.idempotencyKey)],
);

export const adminAudit = sqliteTable("admin_audit", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  summary: text("summary").notNull(),
  createdAt: text("created_at").notNull(),
});

export const catalogueMeta = sqliteTable("catalogue_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
