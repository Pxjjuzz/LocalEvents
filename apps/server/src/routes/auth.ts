import { eq, or } from "drizzle-orm";
import type { Response } from "express";
import { Router } from "express";
import { loginSchema, signupSchema, type UserProfile } from "@led/shared";
import { db } from "../db/client.js";
import { sessions, userPreferences, users } from "../db/schema.js";
import { config } from "../config.js";
import {
  SESSION_COOKIE,
  requireUser,
} from "../lib/auth.js";
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  normalizeEmail,
  normalizeUsername,
  verifyPassword,
} from "../lib/crypto.js";
import { rateLimit } from "../lib/rate-limit.js";
import { HttpError, conflict, unauthorized } from "../lib/errors.js";
import { clientIp, parseWith } from "../lib/validate.js";
import { defaultPreferences, loadInterests, loadPreferences, loadTagWeights } from "../lib/viewer.js";

export const authRouter: Router = Router();

function sessionExpiry(): number {
  return Date.now() + config.sessionTtlDays * 86_400_000;
}

export function issueSession(res: Response, userId: number): void {
  const token = createSessionToken();
  const now = Date.now();
  const expiresAt = sessionExpiry();
  db.insert(sessions)
    .values({
      tokenHash: hashSessionToken(token),
      userId,
      createdAt: now,
      expiresAt,
      lastSeenAt: now,
    })
    .run();
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.cookieSecure,
    path: "/",
    expires: new Date(expiresAt),
  });
}

export function clearSession(res: Response): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.cookieSecure,
    path: "/",
  });
}

export function profilePayload(userId: number): UserProfile {
  const row = db.select().from(users).where(eq(users.id, userId)).get();
  if (!row) throw unauthorized();
  const preferences = loadPreferences(userId);
  return {
    userId: row.id,
    displayName: row.displayName,
    email: row.email,
    username: row.username,
    role: row.role,
    preferences,
    interests: loadInterests(userId),
    tagWeights: loadTagWeights(userId),
  };
}

authRouter.post("/signup", async (req, res) => {
  const limit = rateLimit(clientIp(req), { key: "signup", windowMs: 15 * 60_000, max: 8 });
  if (!limit.ok) throw new HttpError(429, "rate_limited", "Too many attempts. Try again in a few minutes.");

  const input = parseWith(signupSchema, req.body);
  const email = input.email.trim();
  const emailNormalized = normalizeEmail(email);
  const username = input.username.trim();
  const usernameNormalized = normalizeUsername(username);

  const existing = db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.emailNormalized, emailNormalized), eq(users.usernameNormalized, usernameNormalized)))
    .get();
  if (existing) {
    throw conflict("That email or username is already registered.");
  }

  const passwordHash = await hashPassword(input.password);
  const now = new Date().toISOString();

  let userId: number;
  try {
    const result = db
      .insert(users)
      .values({
        email,
        emailNormalized,
        username,
        usernameNormalized,
        displayName: input.displayName.trim(),
        passwordHash,
        role: "user",
        createdAt: now,
        updatedAt: now,
      })
      .run();
    userId = Number(result.lastInsertRowid);
  } catch {
    throw conflict("That email or username is already registered.");
  }

  const defaults = defaultPreferences();
  db.insert(userPreferences)
    .values({
      userId,
      cityId: defaults.cityId,
      stateCode: defaults.stateCode,
      budgetMaxPaise: defaults.budgetMaxPaise,
      radiusKm: defaults.radiusKm,
      schedule: defaults.schedule,
      theme: defaults.theme,
      personalizationEnabled: true,
      historyEnabled: true,
      useApproxLocation: false,
      approxLat: null,
      approxLng: null,
      updatedAt: now,
    })
    .run();

  issueSession(res, userId);
  res.status(201).json({ user: profilePayload(userId) });
});

authRouter.post("/login", async (req, res) => {
  const ipLimit = rateLimit(clientIp(req), { key: "login-ip", windowMs: 15 * 60_000, max: 20 });
  if (!ipLimit.ok) throw new HttpError(429, "rate_limited", "Too many attempts. Try again in a few minutes.");

  const input = parseWith(loginSchema, req.body);
  const identifier = input.identifier.trim();
  const identifierKey = identifier.toLowerCase();
  const idLimit = rateLimit(identifierKey, { key: "login-id", windowMs: 15 * 60_000, max: 10 });
  if (!idLimit.ok) throw new HttpError(429, "rate_limited", "Too many attempts for this account. Try again later.");

  const row = db
    .select()
    .from(users)
    .where(or(eq(users.emailNormalized, identifierKey), eq(users.usernameNormalized, identifierKey)))
    .get();

  if (!row) {
    // Spend comparable time even when the account does not exist.
    await verifyPassword(input.password, "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin");
    throw unauthorized("Email, username or password is incorrect.");
  }

  const ok = await verifyPassword(input.password, row.passwordHash);
  if (!ok) throw unauthorized("Email, username or password is incorrect.");

  issueSession(res, row.id);
  res.json({ user: profilePayload(row.id) });
});

authRouter.post("/logout", (req, res) => {
  if (req.sessionId) {
    db.update(sessions).set({ revokedAt: Date.now() }).where(eq(sessions.id, req.sessionId)).run();
  }
  clearSession(res);
  res.status(204).end();
});

authRouter.get("/me", (req, res) => {
  if (!req.user) {
    res.json({ user: null, csrfToken: res.locals.csrfToken as string });
    return;
  }
  db.update(sessions)
    .set({ lastSeenAt: Date.now() })
    .where(eq(sessions.id, req.sessionId ?? 0))
    .run();
  res.json({ user: profilePayload(req.user.id), csrfToken: res.locals.csrfToken as string });
});

authRouter.post("/logout-all", (req, res) => {
  const user = requireUser(req);
  db.update(sessions).set({ revokedAt: Date.now() }).where(eq(sessions.userId, user.id)).run();
  clearSession(res);
  res.status(204).end();
});
