/**
 * Single-process, in-memory rate limiter. It is deliberately simple: this app
 * runs locally on one Node process, so a shared store would be false comfort.
 * Limits are per client IP and per named bucket.
 */

interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5_000;

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  key: string;
}

export function rateLimit(key: string, options: RateLimitOptions): { ok: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const composite = `${options.key}:${key}`;
  let bucket = buckets.get(composite);
  if (!bucket) {
    if (buckets.size >= MAX_BUCKETS) buckets.clear();
    bucket = { hits: [] };
    buckets.set(composite, bucket);
  }
  bucket.hits = bucket.hits.filter((timestamp) => now - timestamp < options.windowMs);
  if (bucket.hits.length >= options.max) {
    const oldest = bucket.hits[0] ?? now;
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((options.windowMs - (now - oldest)) / 1000)) };
  }
  bucket.hits.push(now);
  return { ok: true, retryAfterSeconds: 0 };
}

export function resetRateLimits(): void {
  buckets.clear();
}
