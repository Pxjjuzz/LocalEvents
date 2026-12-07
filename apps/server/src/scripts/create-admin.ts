import readline from "node:readline/promises";
import { eq, or } from "drizzle-orm";
import { signupSchema } from "@led/shared";
import { db, sqlite } from "../db/client.js";
import { migrate } from "../db/migrate.js";
import { users, userPreferences } from "../db/schema.js";
import { hashPassword } from "../lib/crypto.js";
import { defaultPreferences } from "../lib/viewer.js";
import { argString, parseArgs } from "./args.js";

migrate(sqlite);
const args = parseArgs(process.argv.slice(2));

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

async function ask(label: string, fallback?: string): Promise<string> {
  if (fallback) return fallback;
  const answer = (await rl.question(label)).trim();
  return answer;
}

const email = await ask("Admin email: ", argString(args, "email") ?? undefined);
const username = await ask("Admin username: ", argString(args, "username") ?? undefined);
const displayName = await ask(
  "Display name: ",
  argString(args, "display-name") ?? argString(args, "displayName") ?? username,
);
const password =
  argString(args, "password") ??
  process.env.ADMIN_PASSWORD ??
  (await ask("Password (10+ characters, visible while typing): "));

rl.close();

const parsed = signupSchema.safeParse({ email, username, displayName, password });
if (!parsed.success) {
  console.error("Could not create the admin account:");
  for (const [field, messages] of Object.entries(parsed.error.flatten().fieldErrors)) {
    console.error(`  ${field}: ${(messages ?? []).join(", ")}`);
  }
  process.exit(1);
}

const emailNormalized = parsed.data.email.toLowerCase();
const usernameNormalized = parsed.data.username.toLowerCase();

const existing = db
  .select({ id: users.id, role: users.role })
  .from(users)
  .where(or(eq(users.emailNormalized, emailNormalized), eq(users.usernameNormalized, usernameNormalized)))
  .get();

const now = new Date().toISOString();
const passwordHash = await hashPassword(parsed.data.password);

if (existing) {
  if (args.promote !== true) {
    console.error(
      `A user already exists with that email or username (role: ${existing.role}). Re-run with --promote to make it an admin.`,
    );
    process.exit(1);
  }
  db.update(users)
    .set({ role: "admin", passwordHash, updatedAt: now })
    .where(eq(users.id, existing.id))
    .run();
  console.log(`Promoted existing user #${existing.id} to admin and rotated its password.`);
} else {
  const result = db
    .insert(users)
    .values({
      email: parsed.data.email,
      emailNormalized,
      username: parsed.data.username,
      usernameNormalized,
      displayName: parsed.data.displayName,
      passwordHash,
      role: "admin",
      createdAt: now,
      updatedAt: now,
    })
    .run();
  const userId = Number(result.lastInsertRowid);
  const defaults = defaultPreferences();
  db.insert(userPreferences)
    .values({
      userId,
      ...defaults,
      personalizationEnabled: true,
      historyEnabled: true,
      updatedAt: now,
    })
    .run();
  console.log(`Created admin #${userId} (${parsed.data.username}).`);
}

console.log("Sign in at /login with this account, then open /admin.");
sqlite.close();
