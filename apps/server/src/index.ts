import { config } from "./config.js";
import { sqlite } from "./db/client.js";
import { migrate } from "./db/migrate.js";
import { seedDatabase } from "./db/seed.js";
import { createApp } from "./app.js";

const migration = migrate(sqlite);
if (migration.applied.length) {
  console.log(`Applied migrations: ${migration.applied.join(", ")}`);
}

if (process.env.SKIP_SEED !== "true") {
  const seeded = seedDatabase(sqlite);
  console.log(
    `Catalogue ready: ${seeded.events} events, ${seeded.cities} cities, ${seeded.states} states/UTs (${seeded.created} new, ${seeded.updated} refreshed).`,
  );
}

const app = createApp();
const server = app.listen(config.port, config.host, () => {
  console.log(`API listening on http://${config.host}:${config.port}`);
  console.log(`Database: ${config.dbPath}`);
});

function shutdown(signal: string): void {
  console.log(`${signal} received, closing.`);
  server.close(() => {
    try {
      sqlite.close();
    } finally {
      process.exit(0);
    }
  });
  setTimeout(() => process.exit(1), 5_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
