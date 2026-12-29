import "server-only";
import { db } from "./db";
import { AppError } from "./errors";

/** Counts one hit atomically and returns the total in the current window. */
export async function hit(key: string, windowSec: number): Promise<number> {
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, (now() AT TIME ZONE 'UTC') + make_interval(secs => ${windowSec}::int))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" <= (now() AT TIME ZONE 'UTC') THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" <= (now() AT TIME ZONE 'UTC') THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  return rows[0].count;
}

export async function limit(key: string, max: number, windowSec: number) {
  if ((await hit(key, windowSec)) > max) {
    throw new AppError("rate_limited", "Too many attempts. Please wait a few minutes and try again.", 429);
  }
}

export const clearLimit = (key: string) => db.rateLimit.deleteMany({ where: { key } });
