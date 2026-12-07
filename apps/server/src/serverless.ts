import { sqlite } from "./db/client.js";
import { migrate } from "./db/migrate.js";
import { seedDatabase } from "./db/seed.js";
import { createApp } from "./app.js";

migrate(sqlite);
if (process.env.SKIP_SEED !== "true") {
  seedDatabase(sqlite);
}

const app = createApp();
export default app;
