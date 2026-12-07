import { asc, eq } from "drizzle-orm";
import { db, sqlite } from "../db/client.js";
import { migrate } from "../db/migrate.js";
import { eventSources, events } from "../db/schema.js";
import { parseArgs } from "./args.js";

migrate(sqlite);
const args = parseArgs(process.argv.slice(2));
const check = args.check === true;
const timeoutMs = Number(args.timeout ?? 12_000);

interface Row {
  title: string;
  slug: string;
  url: string;
  publisher: string;
  verifiedAt: string;
}

const rows: Row[] = db
  .select({
    title: events.title,
    slug: events.slug,
    url: eventSources.url,
    publisher: eventSources.publisher,
    verifiedAt: eventSources.verifiedAt,
  })
  .from(eventSources)
  .innerJoin(events, eq(eventSources.eventId, events.id))
  .orderBy(asc(events.startDate))
  .all();

console.log(`${rows.length} source links across ${new Set(rows.map((row) => row.slug)).size} events.`);
if (!check) {
  for (const row of rows) {
    console.log(`${row.verifiedAt.slice(0, 10)}  ${row.slug}  ${row.url}`);
  }
  console.log("\nPass --check to request each URL. Network checks are informational only.");
  sqlite.close();
  process.exit(0);
}

async function probe(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": "local-events-india-source-check/1.0" },
    });
    if (response.status === 405 || response.status === 501) {
      response = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "user-agent": "local-events-india-source-check/1.0" },
      });
    }
    return `${response.status} ${response.statusText}`.trim();
  } catch (error) {
    return `error: ${(error as Error).message}`;
  } finally {
    clearTimeout(timer);
  }
}

const unique = [...new Set(rows.map((row) => row.url))];
let failures = 0;
for (const url of unique) {
  const result = await probe(url);
  if (!/^2\d\d/.test(result)) failures += 1;
  console.log(`${result.padEnd(24)} ${url}`);
}

console.log(`\nChecked ${unique.length} unique URLs. ${failures} did not return 2xx.`);
console.log("A failed probe can be a bot wall or an offline machine; re-open the page before changing a record.");
sqlite.close();
