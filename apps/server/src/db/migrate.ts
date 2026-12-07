import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { AppSqlite } from "./client.js";
import { config } from "../config.js";

const EMBEDDED_INIT_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS states (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('state', 'union_territory')),
  aliases TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS cities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  state_code TEXT NOT NULL REFERENCES states(code) ON UPDATE CASCADE,
  latitude REAL,
  longitude REAL,
  aliases TEXT NOT NULL DEFAULT '[]',
  provenance TEXT,
  UNIQUE (name, state_code)
);
CREATE INDEX IF NOT EXISTS cities_state_idx ON cities (state_code);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL,
  username_normalized TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER,
  last_seen_at INTEGER
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  city_id INTEGER REFERENCES cities(id) ON DELETE SET NULL,
  state_code TEXT REFERENCES states(code),
  budget_max_paise INTEGER,
  radius_km INTEGER,
  schedule TEXT NOT NULL DEFAULT 'any' CHECK (schedule IN ('any', 'weekend', 'weekday', 'evening', 'morning')),
  theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light')),
  personalization_enabled INTEGER NOT NULL DEFAULT 1,
  history_enabled INTEGER NOT NULL DEFAULT 1,
  use_approx_location INTEGER NOT NULL DEFAULT 0,
  approx_lat REAL,
  approx_lng REAL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_interests (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  weight REAL NOT NULL CHECK (weight >= 0 AND weight <= 1),
  PRIMARY KEY (user_id, category)
);

CREATE TABLE IF NOT EXISTS user_tag_weights (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tag_normalized TEXT NOT NULL,
  tag_label TEXT NOT NULL,
  weight REAL NOT NULL CHECK (weight >= 0 AND weight <= 1),
  PRIMARY KEY (user_id, tag_normalized)
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('public_event', 'festival_observance')),
  venue TEXT,
  city_id INTEGER REFERENCES cities(id) ON DELETE SET NULL,
  state_code TEXT NOT NULL REFERENCES states(code),
  latitude REAL,
  longitude REAL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  start_time TEXT,
  end_time TEXT,
  time_precision TEXT NOT NULL DEFAULT 'date' CHECK (time_precision IN ('date', 'datetime')),
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  price_min_paise INTEGER,
  price_max_paise INTEGER,
  currency TEXT NOT NULL DEFAULT 'INR',
  official_url TEXT,
  image TEXT,
  image_kind TEXT NOT NULL DEFAULT 'none' CHECK (image_kind IN ('representative_artwork', 'official', 'none')),
  image_credit TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled', 'archived')),
  verified_at TEXT NOT NULL,
  published_at TEXT,
  demo_booking_enabled INTEGER NOT NULL DEFAULT 0,
  demo_capacity INTEGER,
  demo_booked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (end_date IS NULL OR end_date >= start_date),
  CHECK (price_min_paise IS NULL OR price_min_paise >= 0),
  CHECK (price_max_paise IS NULL OR price_min_paise IS NULL OR price_max_paise >= price_min_paise),
  CHECK (demo_capacity IS NULL OR demo_booked >= 0),
  CHECK (demo_capacity IS NULL OR demo_booked <= demo_capacity)
);
CREATE INDEX IF NOT EXISTS events_discovery_idx ON events (status, start_date);
CREATE INDEX IF NOT EXISTS events_city_idx ON events (city_id, start_date);
CREATE INDEX IF NOT EXISTS events_state_idx ON events (state_code, start_date);
CREATE INDEX IF NOT EXISTS events_type_idx ON events (event_type, start_date);

CREATE TABLE IF NOT EXISTS event_tags (
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  PRIMARY KEY (event_id, tag)
);
CREATE INDEX IF NOT EXISTS event_tags_tag_idx ON event_tags (tag);

CREATE TABLE IF NOT EXISTS event_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  publisher TEXT NOT NULL,
  verified_at TEXT NOT NULL,
  supports TEXT NOT NULL DEFAULT '[]',
  notes TEXT
);
CREATE INDEX IF NOT EXISTS event_sources_event_idx ON event_sources (event_id);

CREATE TABLE IF NOT EXISTS saved_events (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, event_id)
);
CREATE INDEX IF NOT EXISTS saved_events_user_idx ON saved_events (user_id, created_at);

CREATE TABLE IF NOT EXISTS interactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('view', 'save', 'unsave', 'booking', 'cancel_booking', 'dismiss')),
  created_at TEXT NOT NULL,
  dedupe_key TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS interactions_user_idx ON interactions (user_id, created_at);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity >= 1 AND quantity <= 10),
  unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise >= 0),
  total_paise INTEGER NOT NULL CHECK (total_paise >= 0),
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  idempotency_key TEXT NOT NULL,
  snapshot_title TEXT NOT NULL,
  snapshot_start_date TEXT NOT NULL,
  snapshot_city TEXT,
  snapshot_venue TEXT,
  demo INTEGER NOT NULL DEFAULT 1 CHECK (demo = 1),
  created_at TEXT NOT NULL,
  cancelled_at TEXT,
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS bookings_user_idx ON bookings (user_id, created_at);
CREATE INDEX IF NOT EXISTS bookings_event_idx ON bookings (event_id, status);

CREATE TABLE IF NOT EXISTS admin_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_audit_created_idx ON admin_audit (created_at);

CREATE TABLE IF NOT EXISTS catalogue_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

export function migrate(
  sqlite: AppSqlite,
  migrationsDir: string = config.migrationsDir,
): MigrationResult {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const entries: { version: string; sql: string }[] = fs.existsSync(migrationsDir)
    ? fs
        .readdirSync(migrationsDir)
        .filter((file) => file.endsWith(".sql"))
        .sort()
        .map((file) => ({
          version: file,
          sql: fs.readFileSync(path.join(migrationsDir, file), "utf8"),
        }))
    : [{ version: "0001_init.sql", sql: EMBEDDED_INIT_SQL }];

  const appliedNow: string[] = [];
  const skipped: string[] = [];
  const hasMigration = sqlite.prepare("SELECT 1 FROM schema_migrations WHERE version = ?");
  const recordMigration = sqlite.prepare(
    "INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)",
  );

  for (const entry of entries) {
    if (hasMigration.get(entry.version)) {
      skipped.push(entry.version);
      continue;
    }
    sqlite.exec("BEGIN");
    try {
      sqlite.exec(entry.sql);
      recordMigration.run(entry.version, new Date().toISOString());
      sqlite.exec("COMMIT");
      appliedNow.push(entry.version);
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw new Error(`Migration ${entry.version} failed: ${(error as Error).message}`, {
        cause: error,
      });
    }
  }
  return { applied: appliedNow, skipped };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { openDatabase } = await import("./client.js");
  const { sqlite } = openDatabase();
  const result = migrate(sqlite);
  console.log(
    `Migrations complete. Applied: ${result.applied.join(", ") || "none"}. Skipped: ${result.skipped.join(", ") || "none"}.`,
  );
  sqlite.close();
}
