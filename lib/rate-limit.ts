export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetInSeconds: number;
}

export interface RateLimiter {
  check: (identifier: string, now?: number) => RateLimitResult;
}

type RateLimitStore = Map<string, number[]>;

const globalForRateLimit = globalThis as unknown as {
  __rootCauseRateLimitBuckets?: Map<string, RateLimitStore>;
};

function getGlobalBucket(bucketKey: string): RateLimitStore {
  if (!globalForRateLimit.__rootCauseRateLimitBuckets) {
    globalForRateLimit.__rootCauseRateLimitBuckets = new Map();
  }
  let store = globalForRateLimit.__rootCauseRateLimitBuckets.get(bucketKey);
  if (!store) {
    store = new Map();
    globalForRateLimit.__rootCauseRateLimitBuckets.set(bucketKey, store);
  }
  return store;
}

let limiterCounter = 0;

/**
 * Creates a memory-safe sliding-window rate limiter backed by globalThis
 * with automatic pruning of expired timestamps and stale identifiers.
 */
export function createRateLimiter(
  { windowMs, maxRequests }: RateLimitOptions,
  bucketKey: string = `limiter-${++limiterCounter}`
): RateLimiter {
  const store = getGlobalBucket(bucketKey);

  const pruneStaleIdentifiers = (cutoff: number) => {
    for (const [key, timestamps] of store.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        store.delete(key);
      } else if (active.length !== timestamps.length) {
        store.set(key, active);
      }
    }
  };

  return {
    check(identifier: string, now: number = Date.now()): RateLimitResult {
      const cutoff = now - windowMs;

      if (store.size > 500) {
        pruneStaleIdentifiers(cutoff);
      }

      const existing = store.get(identifier) ?? [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= maxRequests) {
        store.set(identifier, active);
        const oldestActive = active[0];
        const resetInSeconds = Math.max(1, Math.ceil((oldestActive + windowMs - now) / 1000));
        return {
          allowed: false,
          limit: maxRequests,
          remaining: 0,
          resetInSeconds,
        };
      }

      active.push(now);
      store.set(identifier, active);

      return {
        allowed: true,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - active.length),
        resetInSeconds: Math.max(1, Math.ceil(windowMs / 1000)),
      };
    },
  };
}

export const answerRateLimiter = createRateLimiter(
  { windowMs: 60_000, maxRequests: 25 },
  "answer-api"
);

export function getClientIdentifier(request: Request, fallbackId?: string): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return fallbackId || "anonymous";
}
