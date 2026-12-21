/**
 * Simple rate limiter (uses KV if bound as RATE_LIMIT_KV, else per-isolate memory).
 */

const memoryBuckets = new Map();

export async function checkRateLimit(request, env, { keyPrefix = 'global', limit = 60, windowSec = 60 } = {}) {
  const ip =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';
  const bucketKey = `rl:${keyPrefix}:${ip}:${Math.floor(Date.now() / (windowSec * 1000))}`;

  if (env.RATE_LIMIT_KV) {
    const currentRaw = await env.RATE_LIMIT_KV.get(bucketKey);
    const current = currentRaw ? Number(currentRaw) : 0;
    if (current >= limit) return false;
    await env.RATE_LIMIT_KV.put(bucketKey, String(current + 1), { expirationTtl: windowSec + 10 });
    return true;
  }

  // Fallback in-memory counter per Worker isolate
  const count = memoryBuckets.get(bucketKey) || 0;
  if (count >= limit) return false;
  memoryBuckets.set(bucketKey, count + 1);
  if (memoryBuckets.size > 2000) {
    const firstKey = memoryBuckets.keys().next().value;
    memoryBuckets.delete(firstKey);
  }
  return true;
}
