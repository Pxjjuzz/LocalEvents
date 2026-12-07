import fs from "node:fs";
import { eventInputSchema } from "@led/shared";
import { sqlite } from "../db/client.js";
import { migrate } from "../db/migrate.js";
import { createEvent, slugExists } from "../lib/event-write.js";
import { argString, parseArgs } from "./args.js";

migrate(sqlite);
const args = parseArgs(process.argv.slice(2));
const file = argString(args, "file");
const commit = args.commit === true;

if (!file) {
  console.error("Usage: npm run import:events -w @led/server -- --file ./path/to/events.json [--commit]");
  process.exit(1);
}
if (!fs.existsSync(file)) {
  console.error(`File not found: ${file}`);
  process.exit(1);
}

let records: unknown;
try {
  records = JSON.parse(fs.readFileSync(file, "utf8"));
} catch (error) {
  console.error(`Could not read JSON: ${(error as Error).message}`);
  process.exit(1);
}
if (!Array.isArray(records)) {
  console.error("The file must contain a JSON array of event records.");
  process.exit(1);
}

let valid = 0;
let invalid = 0;
let duplicates = 0;
let inserted = 0;

for (const [index, record] of records.entries()) {
  const parsed = eventInputSchema.safeParse(record);
  if (!parsed.success) {
    invalid += 1;
    console.error(`#${index}: invalid`);
    for (const [field, messages] of Object.entries(parsed.error.flatten().fieldErrors)) {
      console.error(`   ${field}: ${(messages ?? []).join(", ")}`);
    }
    continue;
  }
  valid += 1;
  if (slugExists(parsed.data.slug)) {
    duplicates += 1;
    console.log(`#${index}: skip ${parsed.data.slug} (already in catalogue)`);
    continue;
  }
  if (!commit) {
    console.log(`#${index}: would add ${parsed.data.slug} (${parsed.data.startDate})`);
    continue;
  }
  try {
    createEvent(parsed.data);
    inserted += 1;
    console.log(`#${index}: added ${parsed.data.slug}`);
  } catch (error) {
    console.error(`#${index}: failed (${(error as Error).message})`);
  }
}

console.log(
  `\n${valid} valid, ${invalid} invalid, ${duplicates} duplicate. ${commit ? `${inserted} inserted.` : "Dry run only; add --commit to write."}`,
);
sqlite.close();
