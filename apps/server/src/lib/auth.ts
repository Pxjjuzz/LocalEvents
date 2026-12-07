import type { NextFunction, Request, Response } from "express";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "../db/client.js";
import { sessions, users } from "../db/schema.js";
import { config } from "../config.js";
import { hashSessionToken } from "./crypto.js";
import { HttpError, forbidden, unauthorized } from "./errors.js";

export interface SessionUser {
  id: number;
  email: string;
  username: string;
  displayName: string;
  role: "user" | "admin";
}

declare module "express-serve-static-core" {
  interface Request {
    user?: SessionUser;
    sessionId?: number;
  }
}

export const SESSION_COOKIE = config.sessionCookieName;

export function readSession(req: Request): SessionUser | null {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token || typeof token !== "string") return null;
  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  const row = db
    .select({
      sessionId: sessions.id,
      userId: users.id,
      email: users.email,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt), gt(sessions.expiresAt, now)))
    .get();
  if (!row) return null;
  const user: SessionUser = {
    id: row.userId,
    email: row.email,
    username: row.username,
    displayName: row.displayName,
    role: row.role,
  };
  req.user = user;
  req.sessionId = row.sessionId;
  return user;
}

export function attachUser(req: Request, _res: Response, next: NextFunction): void {
  readSession(req);
  next();
}

export function requireUser(req: Request): SessionUser {
  if (!req.user) throw unauthorized();
  return req.user;
}

export function requireAdmin(req: Request): SessionUser {
  const user = requireUser(req);
  if (user.role !== "admin") throw forbidden("Admin access only.");
  return user;
}

/** Rejects an authenticated-but-stale session id after a credential change. */
export function assertActiveSession(req: Request): void {
  if (!req.sessionId) throw new HttpError(401, "session_expired", "Your session has ended. Sign in again.");
}
