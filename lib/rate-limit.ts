// shortcut: per-process in-memory buckets reset on deploy/cold start, move to shared Redis/Upstash if running multiple instances under heavy attack.
const buckets = new Map<string, { count: number; resetAt: number }>();
const MAX_BUCKETS = 5000;

export function checkRateLimitKey(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): boolean {
  const entry = buckets.get(key);
  if (!entry || now >= entry.resetAt) {
    if (buckets.size >= MAX_BUCKETS) {
      for (const [k, v] of buckets) {
        if (now >= v.resetAt) buckets.delete(k);
      }
      if (buckets.size >= MAX_BUCKETS) buckets.clear();
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

export async function enforceRateLimit(
  scope: string,
  limit: number,
  windowMs: number,
  extraKey?: string
) {
  const { headers } = await import("next/headers");
  const h = await headers();
  const ip =
    h.get("x-real-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",").pop()?.trim() ||
    "unknown";
  if (!checkRateLimitKey(`${scope}:ip:${ip}`, limit, windowMs)) {
    throw new Error("Too many requests. Please try again later.");
  }
  if (extraKey) {
    const normalized = extraKey.trim().toLowerCase();
    if (normalized && !checkRateLimitKey(`${scope}:key:${normalized}`, limit, windowMs)) {
      throw new Error("Too many requests. Please try again later.");
    }
  }
}
