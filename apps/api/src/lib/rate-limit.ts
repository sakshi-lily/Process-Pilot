import type { Redis } from "ioredis";
import { AppError } from "./errors";
import { hashToken } from "./tokens";

export interface RateLimitRule { name: string; limit: number; windowSeconds: number }
export type RateLimiter = (rule: RateLimitRule, subject: string) => Promise<void>;

// Counting and setting the expiry in one step means a crash cannot leave a counter that never resets.
const HIT = `local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return {n, redis.call('TTL', KEYS[1])}`;

/** Throws RATE_LIMITED past the limit. If Redis is down it refuses: guessing passwords must not become free. */
export function createRateLimiter(redis: Pick<Redis, "eval">): RateLimiter {
  return async ({ name, limit, windowSeconds }, subject) => {
    let count: number, ttl: number;
    try { [count, ttl] = (await redis.eval(HIT, 1, `rate:${name}:${hashToken(subject)}`, windowSeconds)) as [number, number]; }
    catch (cause) { throw new AppError("SERVICE_UNAVAILABLE", "This isn't available right now. Try again in a minute.", { cause }); }
    if (count > limit) {
      const minutes = Math.ceil(ttl / 60);
      throw new AppError("RATE_LIMITED", `Too many attempts. Try again in ${minutes === 1 ? "a minute" : `${minutes} minutes`}.`, { retryAfter: ttl });
    }
  };
}
