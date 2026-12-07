import fs from "node:fs";
import path from "node:path";
import { sqlite } from "../db/client.js";
import { config } from "../config.js";

if (config.dbPath === ":memory:") {
  console.error("Cannot back up an in-memory database.");
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const dir = path.join(config.repoRoot, "data", "backups");
fs.mkdirSync(dir, { recursive: true });
const target = path.join(dir, `local-events-${stamp}.db`);

await sqlite.backup(target);
console.log(`Backed up ${config.dbPath}`);
console.log(`         to ${target}`);
sqlite.close();
