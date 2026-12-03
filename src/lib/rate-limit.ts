export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 15;

/**
 * Basic in-memory sliding-window rate limiter keyed by client IP.
 * Note: On serverless platforms (e.g. Vercel), memory is scoped per warm
 * instance and is not shared across cold starts or concurrent regions.
 */
const requestTimestampsByIp = new Map<string, number[]>();

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "anonymous";
}

export function checkRateLimit(
  ip: string,
  options?: { windowMs?: number; maxRequests?: number; now?: number },
): RateLimitResult {
  const windowMs = options?.windowMs ?? DEFAULT_WINDOW_MS;
  const maxRequests = options?.maxRequests ?? DEFAULT_MAX_REQUESTS;
  const now = options?.now ?? Date.now();
  const windowStart = now - windowMs;

  const existing = requestTimestampsByIp.get(ip) ?? [];
  const recent = existing.filter((timestamp) => timestamp > windowStart);

  if (recent.length >= maxRequests) {
    const oldestInWindow = recent[0];
    const retryAfterMs = Math.max(1_000, oldestInWindow + windowMs - now);
    requestTimestampsByIp.set(ip, recent);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recent.push(now);
  requestTimestampsByIp.set(ip, recent);

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSeconds: 0,
  };
}

/** Clears in-memory rate-limit counters (intended for unit tests). */
export function resetRateLimiter(): void {
  requestTimestampsByIp.clear();
}
