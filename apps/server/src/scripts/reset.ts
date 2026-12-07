import fs from "node:fs";
import path from "node:path";
import { config } from "../config.js";
import { parseArgs } from "./args.js";

const args = parseArgs(process.argv.slice(2));
if (!args.yes) {
  console.error("Refusing to delete data without confirmation.");
  console.error("Run: npm run db:reset -w @led/server -- --yes");
  process.exit(1);
}

if (config.dbPath === ":memory:") {
  console.log("In-memory database: nothing to delete.");
  process.exit(0);
}

for (const suffix of ["", "-wal", "-shm"]) {
  const target = `${config.dbPath}${suffix}`;
  if (fs.existsSync(target)) {
    fs.rmSync(target);
    console.log(`Removed ${path.relative(config.repoRoot, target)}`);
  }
}

const { sqlite } = await import("../db/client.js");
const { migrate } = await import("../db/migrate.js");
const { seedDatabase } = await import("../db/seed.js");

migrate(sqlite);
const result = seedDatabase(sqlite);
console.log(`Rebuilt database with ${result.events} events.`);
sqlite.close();
