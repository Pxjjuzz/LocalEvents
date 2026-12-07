import { sqlite } from "../db/client.js";
import { migrate } from "../db/migrate.js";
import { seedDatabase } from "../db/seed.js";
import { config } from "../config.js";

migrate(sqlite);
const result = seedDatabase(sqlite);
console.log(
  `Seeded ${result.states} states/UTs, ${result.cities} cities, ${result.events} events (${result.created} new, ${result.updated} refreshed).`,
);
console.log(`Database: ${config.dbPath}`);
sqlite.close();
