// Lightweight in-memory sliding-window rate limiter.
// For multi-instance deployments swap for Redis/Upstash (same signature).

const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const start = now - windowMs;
  const hits = (buckets.get(key) ?? []).filter((t) => t > start);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  return true;
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "anon"
  );
}
