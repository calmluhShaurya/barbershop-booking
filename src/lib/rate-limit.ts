import "server-only";
import { headers } from "next/headers";
import { sql as dsql } from "drizzle-orm";
import { db } from "@/db";

/**
 * Fixed-window limiter backed by Postgres so it works across instances.
 * Returns true if the request is allowed.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await db.execute<{ hits: number }>(dsql`
    INSERT INTO rate_limits (key, window_start, hits)
    VALUES (${key}, now(), 1)
    ON CONFLICT (key) DO UPDATE SET
      hits = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                  THEN 1 ELSE rate_limits.hits + 1 END,
      window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                  THEN now() ELSE rate_limits.window_start END
    RETURNING hits
  `);
  const hits = Number((rows as unknown as { hits: number }[])[0]?.hits ?? 1);
  return hits <= limit;
}

/** Best-effort client IP. Behind a proxy, make sure it sets x-forwarded-for. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}
