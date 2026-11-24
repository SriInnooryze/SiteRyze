/**
 * Small in-memory sliding-window rate limiter.
 *
 * Good enough for one API process. When SiteRyze runs on several servers this
 * must move to Redis (still an open decision), otherwise each server counts alone.
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();

  return {
    /** Records a hit and returns false if the key is over its limit. */
    allow(key: string): boolean {
      const now = Date.now();
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      // Keep memory bounded: drop keys with no recent hits now and then.
      if (hits.size > 10_000) {
        for (const [k, times] of hits) if (!times.some((t) => now - t < windowMs)) hits.delete(k);
      }
      return true;
    },
    reset() {
      hits.clear();
    },
  };
}
