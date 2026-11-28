/**
 * In-memory sliding-window rate limiter, per key (IP). Good enough for the prototype:
 * it resets on deploy and isn't shared across serverless instances.
 * Swap for Upstash / Vercel KV before real traffic.
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();

  return {
    check(key: string): { ok: true } | { ok: false; retryAfterSec: number } {
      const now = Date.now();
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);

      if (recent.length >= limit) {
        hits.set(key, recent);
        return { ok: false, retryAfterSec: Math.ceil((recent[0] + windowMs - now) / 1000) };
      }
      recent.push(now);
      hits.set(key, recent);

      // Keep memory bounded if lots of distinct IPs show up.
      if (hits.size > 5000) {
        for (const [k, ts] of hits) if (now - (ts.at(-1) ?? 0) > windowMs) hits.delete(k);
      }
      return { ok: true };
    },
  };
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "local";
}
