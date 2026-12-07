import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { AppSqlite } from "./client.js";
import { config } from "../config.js";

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
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  const appliedNow: string[] = [];
  const skipped: string[] = [];
  const hasMigration = sqlite.prepare("SELECT 1 FROM schema_migrations WHERE version = ?");
  const recordMigration = sqlite.prepare(
    "INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)",
  );

  for (const file of files) {
    if (hasMigration.get(file)) {
      skipped.push(file);
      continue;
    }
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    sqlite.exec("BEGIN");
    try {
      sqlite.exec(sql);
      recordMigration.run(file, new Date().toISOString());
      sqlite.exec("COMMIT");
      appliedNow.push(file);
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`, { cause: error });
    }
  }
  return { applied: appliedNow, skipped };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { sqlite, db } = await import("./client.js");
  const result = migrate(sqlite);
  console.log(
    result.applied.length
      ? `Applied ${result.applied.length} migration(s): ${result.applied.join(", ")}`
      : "Database already up to date.",
  );
  console.log(`Database: ${config.dbPath}`);
  db.$client.close();
}
