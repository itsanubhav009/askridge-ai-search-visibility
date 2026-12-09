import "server-only"

/** In-memory limiter per serverless instance. Good enough to slow down guessing; swap for Redis at scale. */
const buckets = new Map<string, { n: number; reset: number }>()

export function limited(key: string, max: number, windowMs: number) {
  const now = Date.now()
  const e = buckets.get(key)
  if (!e || e.reset < now) {
    buckets.set(key, { n: 1, reset: now + windowMs })
    return false
  }
  return ++e.n > max
}

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local"
}
