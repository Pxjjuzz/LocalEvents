import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));
dotenv.config({ path: path.join(repoRoot, ".env") });

const isVercel = process.env.VERCEL === "1";

function resolveDbPath(value: string): string {
  if (value === ":memory:") return value;
  return path.isAbsolute(value) ? value : path.resolve(repoRoot, value);
}

const nodeEnv = process.env.NODE_ENV ?? "development";
const defaultDbPath = isVercel ? "/tmp/local-events.db" : "./data/local-events.db";

export const config = {
  repoRoot,
  nodeEnv,
  isVercel,
  isProduction: nodeEnv === "production",
  dbPath: resolveDbPath(process.env.DATABASE_PATH ?? defaultDbPath),
  port: Number(process.env.PORT ?? 3000),
  host: process.env.HOST ?? "127.0.0.1",
  appOrigin: process.env.APP_ORIGIN ?? "http://localhost:5173",
  cookieSecure: isVercel ? process.env.COOKIE_SECURE !== "false" : process.env.COOKIE_SECURE === "true",
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS ?? 14),
  sessionCookieName: "led_session",
  migrationsDir: path.join(repoRoot, "apps/server/migrations"),
  webDistDir: path.join(repoRoot, "apps/web/dist"),
  staticTileUrl:
    process.env.TILE_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
} as const;

export function allowedOrigins(): string[] {
  const origins = new Set<string>([config.appOrigin]);
  if (process.env.VERCEL_URL) {
    origins.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  origins.add(`http://localhost:${config.port}`);
  origins.add(`http://127.0.0.1:${config.port}`);
  origins.add("http://localhost:5173");
  origins.add("http://127.0.0.1:5173");
  return [...origins];
}
