/**
 * Small in-process sliding-window limiter for local/MVP use.
 * A Redis-backed store replaces this when the worker infrastructure arrives.
 */
export const RATE_LIMIT = {
  maxAttempts: 5,
  windowMs: 15 * 60 * 1000,
} as const;

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

function prune(now: number) {
  for (const [key, value] of buckets) {
    if (value.resetAt <= now) buckets.delete(key);
  }
}

export function isBlocked(key: string, now = Date.now()) {
  prune(now);
  const bucket = buckets.get(key);
  return Boolean(bucket && bucket.resetAt > now && bucket.count >= RATE_LIMIT.maxAttempts);
}

export function recordFailure(key: string, now = Date.now()) {
  prune(now);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + RATE_LIMIT.windowMs });
    return;
  }
  bucket.count += 1;
}

export function clearFailures(key: string) {
  buckets.delete(key);
}
