import { sqlite } from "../db/client.js";
import { migrate } from "../db/migrate.js";
import { config } from "../config.js";

const result = migrate(sqlite);
console.log(
  result.applied.length
    ? `Applied ${result.applied.length} migration(s): ${result.applied.join(", ")}`
    : "Database already up to date.",
);
console.log(`Database: ${config.dbPath}`);
sqlite.close();
