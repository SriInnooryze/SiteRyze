/**
 * Small in-memory sliding-window rate limiter.
 *
 * Good enough for one API process. When SiteRyze runs on several servers this
 * must move to Redis (still an open decision), otherwise each server counts alone.
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();
  const recentHits = (key: string, now: number) => (hits.get(key) ?? []).filter((t) => now - t < windowMs);

  function record(key: string, now: number, recent: number[]) {
    recent.push(now);
    hits.set(key, recent);
    // Keep memory bounded: drop keys with no recent hits now and then.
    if (hits.size > 10_000) {
      for (const [k, times] of hits) if (!times.some((t) => now - t < windowMs)) hits.delete(k);
    }
  }

  return {
    /** Records a hit and returns false if the key is over its limit. */
    allow(key: string): boolean {
      const now = Date.now();
      const recent = recentHits(key, now);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      record(key, now, recent);
      return true;
    },
    /** True if the key has used up its limit. Records nothing (for limits that count only failures). */
    blocked(key: string): boolean {
      return recentHits(key, Date.now()).length >= limit;
    },
    /** Records one hit (e.g. a failed sign-in) without checking. */
    hit(key: string) {
      const now = Date.now();
      record(key, now, recentHits(key, now));
    },
    /** Forgets one key (e.g. after a successful sign-in). */
    clear(key: string) {
      hits.delete(key);
    },
    reset() {
      hits.clear();
    },
  };
}
