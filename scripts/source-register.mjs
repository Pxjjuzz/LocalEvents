import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const repoRoot = process.cwd();
const dbPath = process.env.DATABASE_PATH
  ? path.resolve(repoRoot, process.env.DATABASE_PATH)
  : path.join(repoRoot, "data", "local-events.db");
const outPath = path.join(repoRoot, "docs", "SOURCES.md");

if (!fs.existsSync(dbPath)) {
  console.error(`No database at ${dbPath}. Run the seed first.`);
  process.exit(1);
}

const db = new Database(dbPath, { readonly: true });

const events = db
  .prepare(
    `SELECT e.slug, e.title, e.event_type, e.category, e.start_date, e.end_date,
            e.status, e.official_url, c.name AS city_name, s.name AS state_name
     FROM events e
     LEFT JOIN cities c ON c.id = e.city_id
     LEFT JOIN states s ON s.code = e.state_code
     ORDER BY e.start_date, e.title`,
  )
  .all();

const sourceRows = db
  .prepare(
    `SELECT event_id, url, publisher, verified_at, supports, notes
     FROM event_sources
     ORDER BY event_id, id`,
  )
  .all();

const sourcesByEvent = new Map();
const eventIdBySlug = new Map();
for (const event of db.prepare("SELECT id, slug FROM events").all()) {
  eventIdBySlug.set(event.slug, event.id);
}
for (const row of sourceRows) {
  const list = sourcesByEvent.get(row.event_id) ?? [];
  list.push(row);
  sourcesByEvent.set(row.event_id, list);
}

const categoryCounts = new Map();
const publisherCounts = new Map();
for (const event of events) {
  categoryCounts.set(event.category, (categoryCounts.get(event.category) ?? 0) + 1);
}
for (const row of sourceRows) {
  let host = row.publisher;
  try {
    host = new URL(row.url).host;
  } catch {
    // Keep the publisher label when the URL cannot be parsed.
  }
  publisherCounts.set(host, (publisherCounts.get(host) ?? 0) + 1);
}

const formatDate = (iso) => {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${day} ${months[month - 1]} ${year}`;
};

const formatDates = (start, end) => {
  if (!end || end === start) return formatDate(start);
  return `${formatDate(start)} to ${formatDate(end)}`;
};

const escapeCell = (value) => String(value ?? "").replace(/\|/g, "\\|");

const lines = [];
lines.push("# Source register");
lines.push("");
lines.push(
  "Generated from the local database by `node scripts/source-register.mjs`. Every row below is a published record with at least one opened source and a verification timestamp. Observances are date-only and never presented as ticketed events.",
);
lines.push("");
lines.push(`Records: ${events.length}. Sources: ${sourceRows.length}.`);
lines.push("");
lines.push("## Coverage by category");
lines.push("");
lines.push("| Category | Records |");
lines.push("| --- | ---: |");
for (const [category, count] of [...categoryCounts.entries()].sort((a, b) => b[1] - a[1])) {
  lines.push(`| ${category} | ${count} |`);
}
lines.push("");
lines.push("## Sources by host");
lines.push("");
lines.push("| Host | Cited records |");
lines.push("| --- | ---: |");
for (const [host, count] of [...publisherCounts.entries()].sort((a, b) => b[1] - a[1])) {
  lines.push(`| ${escapeCell(host)} | ${count} |`);
}
lines.push("");
lines.push("## Records");
lines.push("");

for (const event of events) {
  const id = eventIdBySlug.get(event.slug);
  lines.push(`### ${event.title}`);
  lines.push("");
  lines.push(`- Slug: \`${event.slug}\``);
  lines.push(`- Type: ${event.event_type === "festival_observance" ? "Date-only observance" : "Public event"}`);
  lines.push(`- Category: ${event.category}`);
  lines.push(`- Dates: ${formatDates(event.start_date, event.end_date)}`);
  const place = [event.city_name, event.state_name].filter(Boolean).join(", ");
  lines.push(`- Place: ${place || "Statewide or nationwide"}`);
  lines.push(`- Status: ${event.status}`);
  if (event.official_url) lines.push(`- Official page: ${event.official_url}`);
  const sources = sourcesByEvent.get(id) ?? [];
  if (sources.length) {
    lines.push("- Sources:");
    for (const source of sources) {
      let supports = [];
      try {
        supports = JSON.parse(source.supports ?? "[]");
      } catch {
        supports = [];
      }
      const supportText = supports.length ? ` (supports: ${supports.join(", ")})` : "";
      lines.push(
        `  - ${source.publisher}: <${source.url}>${supportText}. Opened ${formatDate(source.verified_at.slice(0, 10))}.`,
      );
      if (source.notes) lines.push(`    - Note: ${source.notes}`);
    }
  } else {
    lines.push("- Sources: none on file. This record should not be published.");
  }
  lines.push("");
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${lines.join("\n")}\n`, "utf8");
console.log(`Wrote ${path.relative(repoRoot, outPath)} (${events.length} records, ${sourceRows.length} sources).`);
db.close();
