import type { NextFunction, Request, Response } from "express";
import { config, allowedOrigins } from "../config.js";
import { createCsrfToken } from "./crypto.js";
import { HttpError } from "./errors.js";

export const CSRF_COOKIE = "led_csrf";
export const CSRF_HEADER = "x-csrf-token";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Double-submit CSRF: a random value in a readable cookie must be echoed in a
 * request header. Mutating requests also require an allowed Origin when the
 * browser sends one, which stops a cross-site form post even before the token
 * check. Both checks run for anonymous requests too.
 */
export function csrfToken(req: Request, res: Response, next: NextFunction): void {
  const existing = req.cookies?.[CSRF_COOKIE];
  const token = typeof existing === "string" && existing.length >= 16 ? existing : createCsrfToken();
  if (!existing || existing !== token) {
    res.cookie(CSRF_COOKIE, token, {
      httpOnly: false,
      sameSite: "lax",
      secure: config.cookieSecure,
      path: "/",
      maxAge: 1000 * 60 * 60 * 24 * 30,
    });
  }
  res.locals.csrfToken = token;
  next();
}

export function requireCsrf(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin");
  if (origin) {
    if (!allowedOrigins().includes(origin)) {
      throw new HttpError(403, "csrf_origin", "This origin is not allowed to change data.");
    }
  } else {
    const referer = req.get("referer");
    if (referer) {
      const base = referer.split("/").slice(0, 3).join("/");
      if (!allowedOrigins().includes(base)) {
        throw new HttpError(403, "csrf_origin", "This origin is not allowed to change data.");
      }
    }
  }

  const header = req.get(CSRF_HEADER);
  const cookie = req.cookies?.[CSRF_COOKIE];
  if (!header || !cookie || header !== cookie) {
    throw new HttpError(403, "csrf_token", "Refresh the page and try again.");
  }
  next();
}
